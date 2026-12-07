import apiClient, { extractErrorMessage } from './apiClient';
import { createServiceRequest } from './requestService';
import { getDatabase } from '../database/sqlite';
import { generateUuid } from '../utils/uuid';

export const SYNC_STATUS = {
  LOCAL_ONLY: 'LOCAL_ONLY',
  PENDING_SYNC: 'PENDING_SYNC',
  SYNCING: 'SYNCING',
  SYNCED: 'SYNCED',
  FAILED: 'FAILED',
  CONFLICT: 'CONFLICT',
};

export async function refreshEmergencyServiceCentres() {
  const res = await apiClient.get('/service-centres/emergency');
  const centres = res.data?.data?.serviceCentres || [];
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM cached_service_centres');
    for (const c of centres) {
      await db.runAsync(
        `INSERT OR REPLACE INTO cached_service_centres
         (id, name, workshop_name, phone, address, service_area, specialization, latitude, longitude, cached_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          c.id,
          c.name,
          c.workshopName || '',
          c.phone,
          c.address || '',
          c.serviceArea || '',
          JSON.stringify(c.specialization || []),
          c.coordinates?.[1] ?? 0,
          c.coordinates?.[0] ?? 0,
          now,
        ]
      );
    }
  });

  return centres;
}

export async function getCachedServiceCentres() {
  const db = await getDatabase();
  const rows = await db.getAllAsync('SELECT * FROM cached_service_centres ORDER BY workshop_name ASC');
  return rows.map((row) => ({
    ...row,
    specialization: safeJsonParse(row.specialization, []),
  }));
}

export async function getEmergencyGuides() {
  const db = await getDatabase();
  const rows = await db.getAllAsync('SELECT * FROM emergency_guides');
  return rows.map((row) => ({
    ...row,
    steps: safeJsonParse(row.steps_json, []),
  }));
}

// Scenario A: Customer Offline Breakdown Drafts
export async function saveLocalBreakdownDraft(userId, draft) {
  const db = await getDatabase();
  const localId = generateUuid();
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO local_breakdown_drafts
     (local_id, user_id, vehicle_id, vehicle_label, breakdown_category, description, address_text, latitude, longitude, contact_phone, additional_instructions, is_emergency, sync_status, last_error, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      localId,
      userId,
      draft.vehicleId || '',
      draft.vehicleLabel || '',
      draft.breakdownCategory,
      draft.description,
      draft.addressText,
      draft.coordinates?.[1] ?? 0,
      draft.coordinates?.[0] ?? 0,
      draft.contactPhone,
      draft.additionalInstructions || '',
      draft.isEmergency ? 1 : 0,
      SYNC_STATUS.LOCAL_ONLY,
      null,
      now,
      now,
    ]
  );

  return localId;
}

export async function listLocalBreakdownDrafts(userId) {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT * FROM local_breakdown_drafts
     WHERE user_id = ? AND sync_status != ?
     ORDER BY created_at DESC`,
    [userId, SYNC_STATUS.SYNCED]
  );
}

export async function deleteLocalBreakdownDraft(localId) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM local_breakdown_drafts WHERE local_id = ?', [localId]);
}

export async function submitLocalBreakdownDraft(localId) {
  const db = await getDatabase();
  const draft = await db.getFirstAsync(
    'SELECT * FROM local_breakdown_drafts WHERE local_id = ?',
    [localId]
  );
  if (!draft) {
    throw new Error('Local breakdown draft not found');
  }
  if (!draft.vehicle_id) {
    throw new Error('Please assign a registered vehicle before submitting');
  }

  await db.runAsync(
    'UPDATE local_breakdown_drafts SET sync_status = ?, updated_at = ? WHERE local_id = ?',
    [SYNC_STATUS.SYNCING, new Date().toISOString(), localId]
  );

  try {
    const created = await createServiceRequest({
      vehicleId: draft.vehicle_id,
      breakdownCategory: draft.breakdown_category,
      description: draft.description,
      coordinates: [draft.longitude ?? 0, draft.latitude ?? 0],
      addressText: draft.address_text,
      locationSource: draft.latitude || draft.longitude ? 'gps' : 'manual',
      contactPhone: draft.contact_phone,
      additionalInstructions: draft.additional_instructions || '',
      isEmergency: draft.is_emergency === 1,
    });

    await db.runAsync(
      'UPDATE local_breakdown_drafts SET sync_status = ?, last_error = NULL, updated_at = ? WHERE local_id = ?',
      [SYNC_STATUS.SYNCED, new Date().toISOString(), localId]
    );
    return created;
  } catch (err) {
    const msg = extractErrorMessage(err, 'Submission failed');
    await db.runAsync(
      'UPDATE local_breakdown_drafts SET sync_status = ?, last_error = ?, updated_at = ? WHERE local_id = ?',
      [SYNC_STATUS.FAILED, msg, new Date().toISOString(), localId]
    );
    throw err;
  }
}

// Scenario B: Mechanic Offline Service Records & Sync Queue
export async function createLocalOfflineServiceRecord(userId, payload) {
  const db = await getDatabase();
  const localId = generateUuid();
  const syncReference = generateUuid();
  const queueId = generateUuid();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO offline_service_records
       (local_id, sync_reference, created_by, customer_name, customer_phone, customer_consent, vehicle_details_json, service_location_json, breakdown_category, work_performed, service_date, charges, payment_status, photos_json, sync_status, server_id, retry_count, last_error, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        localId,
        syncReference,
        userId,
        payload.customerName,
        payload.customerPhone,
        payload.customerConsent ? 1 : 0,
        JSON.stringify(payload.vehicleDetails),
        JSON.stringify(payload.serviceLocation),
        payload.breakdownCategory,
        payload.workPerformed,
        payload.serviceDate || now,
        Number(payload.charges),
        payload.paymentStatus || 'pending',
        JSON.stringify(payload.photos || []),
        SYNC_STATUS.PENDING_SYNC,
        null,
        0,
        null,
        now,
        now,
      ]
    );

    await db.runAsync(
      `INSERT INTO sync_queue
       (id, entity_type, local_id, sync_reference, status, retry_count, next_retry_at, last_error, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        queueId,
        'offline_service_record',
        localId,
        syncReference,
        SYNC_STATUS.PENDING_SYNC,
        0,
        now,
        null,
        now,
        now,
      ]
    );
  });

  return { localId, syncReference };
}

export async function listLocalOfflineServiceRecords(userId) {
  const db = await getDatabase();
  const rows = await db.getAllAsync(
    `SELECT * FROM offline_service_records
     WHERE created_by = ?
     ORDER BY created_at DESC`,
    [userId]
  );

  return rows.map((row) => ({
    ...row,
    vehicleDetails: safeJsonParse(row.vehicle_details_json, {}),
    serviceLocation: safeJsonParse(row.service_location_json, {}),
    photos: safeJsonParse(row.photos_json, []),
  }));
}

export async function syncPendingOfflineRecords(userId, { forceRetry = false } = {}) {
  const db = await getDatabase();
  const nowIso = new Date().toISOString();

  const dueRows = await db.getAllAsync(
    `SELECT r.*, q.id AS queue_id, q.retry_count AS q_retry_count, q.next_retry_at
     FROM offline_service_records r
     INNER JOIN sync_queue q ON q.local_id = r.local_id
     WHERE r.created_by = ?
       AND q.entity_type = 'offline_service_record'
       AND r.sync_status IN ('LOCAL_ONLY', 'PENDING_SYNC', 'FAILED')`,
    [userId]
  );

  const eligible = dueRows.filter((row) => {
    if (forceRetry) return true;
    if (!row.next_retry_at) return true;
    return row.next_retry_at <= nowIso;
  });

  if (eligible.length === 0) {
    return { synced: 0, conflicts: 0, failed: 0 };
  }

  for (const row of eligible) {
    await db.runAsync(
      'UPDATE offline_service_records SET sync_status = ?, updated_at = ? WHERE local_id = ?',
      [SYNC_STATUS.SYNCING, nowIso, row.local_id]
    );
    await db.runAsync(
      'UPDATE sync_queue SET status = ?, updated_at = ? WHERE id = ?',
      [SYNC_STATUS.SYNCING, nowIso, row.queue_id]
    );
  }

  const batchPayload = eligible.map((row) => ({
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerConsent: row.customer_consent === 1,
    vehicleDetails: safeJsonParse(row.vehicle_details_json, {}),
    serviceLocation: safeJsonParse(row.service_location_json, {}),
    breakdownCategory: row.breakdown_category,
    workPerformed: row.work_performed,
    serviceDate: row.service_date,
    charges: row.charges,
    paymentStatus: row.payment_status,
    photos: safeJsonParse(row.photos_json, []),
    syncReference: row.sync_reference,
    clientUpdatedAt: row.updated_at,
  }));

  let syncedCount = 0;
  let conflictCount = 0;
  let failedCount = 0;

  try {
    const res = await apiClient.post('/offline-services/sync', { records: batchPayload });
    const results = res.data?.data?.results || [];
    const byRef = new Map(results.map((r) => [r.syncReference, r]));

    for (const row of eligible) {
      const outcome = byRef.get(row.sync_reference);
      const ts = new Date().toISOString();

      if (!outcome) {
        failedCount += 1;
        await markRowFailed(db, row, 'Missing sync response from server', ts);
        continue;
      }

      if (outcome.status === 'SYNCED' || outcome.status === 'DUPLICATE_PREVENTED') {
        syncedCount += 1;
        await db.runAsync(
          `UPDATE offline_service_records
           SET sync_status = ?, server_id = ?, last_error = NULL, updated_at = ?
           WHERE local_id = ?`,
          [SYNC_STATUS.SYNCED, outcome.serverId || null, ts, row.local_id]
        );
        await db.runAsync(
          'UPDATE sync_queue SET status = ?, last_error = NULL, updated_at = ? WHERE id = ?',
          [SYNC_STATUS.SYNCED, ts, row.queue_id]
        );
      } else if (outcome.status === 'CONFLICT') {
        conflictCount += 1;
        const msg = outcome.error || 'Server copy differs from local record';
        await db.runAsync(
          `UPDATE offline_service_records
           SET sync_status = ?, server_id = ?, last_error = ?, updated_at = ?
           WHERE local_id = ?`,
          [SYNC_STATUS.CONFLICT, outcome.serverId || null, msg, ts, row.local_id]
        );
        await db.runAsync(
          'UPDATE sync_queue SET status = ?, last_error = ?, updated_at = ? WHERE id = ?',
          [SYNC_STATUS.CONFLICT, msg, ts, row.queue_id]
        );
      } else {
        failedCount += 1;
        await markRowFailed(db, row, outcome.error || 'Sync rejected', ts);
      }
    }
  } catch (err) {
    const ts = new Date().toISOString();
    const errMsg = extractErrorMessage(err, 'Network unavailable during sync');
    for (const row of eligible) {
      failedCount += 1;
      await markRowFailed(db, row, errMsg, ts);
    }
  }

  return { synced: syncedCount, conflicts: conflictCount, failed: failedCount };
}

export async function acceptServerCopyForConflict(localId) {
  const db = await getDatabase();
  const ts = new Date().toISOString();
  await db.runAsync(
    'UPDATE offline_service_records SET sync_status = ?, last_error = NULL, updated_at = ? WHERE local_id = ?',
    [SYNC_STATUS.SYNCED, ts, localId]
  );
  await db.runAsync(
    'UPDATE sync_queue SET status = ?, last_error = NULL, updated_at = ? WHERE local_id = ?',
    [SYNC_STATUS.SYNCED, ts, localId]
  );
}

async function markRowFailed(db, row, errorMessage, ts) {
  const nextRetryCount = (row.q_retry_count || 0) + 1;
  const backoffSec = Math.min(120, 5 * Math.pow(3, Math.min(nextRetryCount - 1, 3)));
  const nextRetryAt = new Date(Date.now() + backoffSec * 1000).toISOString();

  await db.runAsync(
    `UPDATE offline_service_records
     SET sync_status = ?, retry_count = ?, last_error = ?, updated_at = ?
     WHERE local_id = ?`,
    [SYNC_STATUS.FAILED, nextRetryCount, errorMessage, ts, row.local_id]
  );
  await db.runAsync(
    `UPDATE sync_queue
     SET status = ?, retry_count = ?, next_retry_at = ?, last_error = ?, updated_at = ?
     WHERE id = ?`,
    [SYNC_STATUS.FAILED, nextRetryCount, nextRetryAt, errorMessage, ts, row.queue_id]
  );
}

function safeJsonParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
