import * as SQLite from 'expo-sqlite';

let dbPromise = null;

const STATIC_EMERGENCY_GUIDES = [
  {
    id: 'guide_safety_first',
    category: 'general',
    title: 'Immediate Breakdown Safety Checklist',
    safety_warning: 'Never stand behind or in front of a stopped vehicle on a fast highway.',
    steps: [
      'Turn on hazard warning lights immediately.',
      'Steer gently onto the leftmost road shoulder or safe lay-by away from traffic.',
      'Apply the parking brake firmly and turn wheels away from traffic.',
      'Place a reflective warning triangle 45-50 meters behind the vehicle if available.',
      'Keep all passengers safely behind the guardrail while waiting for help.',
    ],
  },
  {
    id: 'guide_flat_tyre',
    category: 'flat_tyre',
    title: 'Flat Tyre Safe Inspection',
    safety_warning: 'Never crawl under a vehicle supported only by a scissor jack.',
    steps: [
      'Park on flat, firm ground with handbrake engaged and wheel chocks placed.',
      'Loosen lug nuts slightly before raising the jack.',
      'Confirm spare tyre inflation pressure before lowering the vehicle.',
      'After lowering, tighten lug nuts in a criss-cross star pattern.',
    ],
  },
  {
    id: 'guide_battery',
    category: 'battery_failure',
    title: 'Dead Battery & Jumpstart Precautions',
    safety_warning: 'Keep sparks, flames, and metal tools away from battery terminals.',
    steps: [
      'Switch off headlights, AC, and infotainment before attempting a start.',
      'If jumpstarting: connect RED (+) to dead positive, RED (+) to donor positive, BLACK (-) to donor negative, and final BLACK (-) to an unpainted chassis ground on the dead car.',
      'Do not touch clamps together once connected.',
      'Wait for a qualified mechanic if battery case is swollen or leaking.',
    ],
  },
  {
    id: 'guide_overheating',
    category: 'overheating',
    title: 'Engine Overheating Emergency Steps',
    safety_warning: 'NEVER open a hot radiator cap—pressurized steam causes severe burns.',
    steps: [
      'Pull over immediately and switch off the engine if temperature gauge enters red.',
      'Allow at least 30-45 minutes for the engine bay to cool before inspecting coolant level.',
      'Check underneath for active coolant leaks before restarting.',
    ],
  },
  {
    id: 'guide_brakes',
    category: 'brake_problem',
    title: 'Brake Warning or Loss of Pressure',
    safety_warning: 'Do not drive further if brake pedal sinks to the floor.',
    steps: [
      'Downshift gradually and use hazard lights to alert trailing traffic.',
      'Use the parking brake smoothly only at low speed to avoid skidding.',
      'Stop safely and request flatbed towing or mobile brake inspection.',
    ],
  },
];

async function initializeSchema(db) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS cached_service_centres (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      workshop_name TEXT,
      phone TEXT NOT NULL,
      address TEXT,
      service_area TEXT,
      specialization TEXT,
      latitude REAL,
      longitude REAL,
      cached_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS emergency_guides (
      id TEXT PRIMARY KEY NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      steps_json TEXT NOT NULL,
      safety_warning TEXT
    );

    CREATE TABLE IF NOT EXISTS local_breakdown_drafts (
      local_id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      vehicle_id TEXT,
      vehicle_label TEXT,
      breakdown_category TEXT NOT NULL,
      description TEXT NOT NULL,
      address_text TEXT NOT NULL,
      latitude REAL,
      longitude REAL,
      contact_phone TEXT NOT NULL,
      additional_instructions TEXT,
      is_emergency INTEGER DEFAULT 0,
      sync_status TEXT NOT NULL,
      last_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS offline_service_records (
      local_id TEXT PRIMARY KEY NOT NULL,
      sync_reference TEXT UNIQUE NOT NULL,
      created_by TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_consent INTEGER NOT NULL,
      vehicle_details_json TEXT NOT NULL,
      service_location_json TEXT NOT NULL,
      breakdown_category TEXT NOT NULL,
      work_performed TEXT NOT NULL,
      service_date TEXT NOT NULL,
      charges REAL NOT NULL,
      payment_status TEXT NOT NULL,
      photos_json TEXT,
      sync_status TEXT NOT NULL,
      server_id TEXT,
      retry_count INTEGER DEFAULT 0,
      last_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_queue (
      id TEXT PRIMARY KEY NOT NULL,
      entity_type TEXT NOT NULL,
      local_id TEXT NOT NULL,
      sync_reference TEXT NOT NULL,
      status TEXT NOT NULL,
      retry_count INTEGER DEFAULT 0,
      next_retry_at TEXT,
      last_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  for (const guide of STATIC_EMERGENCY_GUIDES) {
    await db.runAsync(
      `INSERT OR REPLACE INTO emergency_guides (id, category, title, steps_json, safety_warning)
       VALUES (?, ?, ?, ?, ?)`,
      [guide.id, guide.category, guide.title, JSON.stringify(guide.steps), guide.safety_warning]
    );
  }
}

export async function getDatabase() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('smart_roadside_offline.db');
      await initializeSchema(db);
      return db;
    })();
  }
  return dbPromise;
}
