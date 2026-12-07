import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Avatar, Button, Card, Chip, HelperText, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import StatusBadge from '../../components/StatusBadge';
import { COLORS, SPACING } from '../../constants/theme';
import { BREAKDOWN_CATEGORIES, SERVICE_TYPES, VEHICLE_TYPES } from '../../constants/domain';
import { useAuth } from '../../context/AuthContext';
import { updateMechanicProfile } from '../../services/mechanicService';
import { extractErrorMessage } from '../../services/apiClient';

const VERIFICATION_TONE = {
  approved: 'success',
  pending: 'warning',
  rejected: 'danger',
  suspended: 'danger',
};

export default function MechanicProfileScreen({ navigation }) {
  const { user, refreshProfile, signOut } = useAuth();
  const profile = user?.mechanicProfile || {};

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [profileImage, setProfileImage] = useState(user?.profileImage || null);
  const [workshopName, setWorkshopName] = useState(profile.workshopName || '');
  const [address, setAddress] = useState(profile.address || '');
  const [city, setCity] = useState(profile.serviceArea?.city || '');
  const [radiusKm, setRadiusKm] = useState(String(profile.serviceArea?.radiusKm || 15));
  const [experience, setExperience] = useState(String(profile.experience ?? 0));
  const [specialization, setSpecialization] = useState(profile.specialization || ['engine_problem']);
  const [serviceTypes, setServiceTypes] = useState(profile.serviceTypes || ['roadside_repair']);
  const [vehicleTypes, setVehicleTypes] = useState(profile.vehicleTypes || ['car']);
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleItem = (setList, value) => {
    setList((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.7,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      setProfileImage(result.assets[0].uri);
    }
  };

  const handleSave = async () => {
    setServerError('');
    setSuccessMsg('');
    if (name.trim().length < 2 || address.trim().length < 5 || city.trim().length < 2) {
      setServerError('Name, address, and service city are required.');
      return;
    }
    if (specialization.length === 0 || vehicleTypes.length === 0) {
      setServerError('Select at least one specialization and vehicle type.');
      return;
    }

    setSaving(true);
    try {
      await updateMechanicProfile({
        name: name.trim(),
        phone: phone.trim(),
        profileImage,
        workshopName: workshopName.trim(),
        address: address.trim(),
        experience: Number(experience) || 0,
        specialization,
        serviceTypes: serviceTypes.length ? serviceTypes : ['roadside_repair'],
        vehicleTypes,
        serviceArea: {
          city: city.trim(),
          state: profile.serviceArea?.state || '',
          radiusKm: Number(radiusKm) || 15,
        },
      });
      await refreshProfile();
      setSuccessMsg('Mechanic profile updated successfully');
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSaving(false);
    }
  };

  const verificationStatus = profile.verificationStatus || 'pending';
  const initials = (user?.name || 'M')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <ScreenContainer>
      <View style={styles.header}>
        {profileImage ? (
          <Avatar.Image size={72} source={{ uri: profileImage }} />
        ) : (
          <Avatar.Text size={72} label={initials} style={styles.avatar} />
        )}
        <Text variant="titleLarge" style={styles.name}>
          {user?.name}
        </Text>
        <StatusBadge
          label={`VERIFICATION: ${verificationStatus.toUpperCase()}`}
          tone={VERIFICATION_TONE[verificationStatus] || 'warning'}
        />
        {profile.verificationRemarks ? (
          <Text variant="bodySmall" style={styles.remarks}>
            Admin note: {profile.verificationRemarks}
          </Text>
        ) : null}
      </View>

      <Card style={styles.card}>
        <Card.Content>
          <Button mode="outlined" icon="camera" onPress={pickPhoto} style={styles.photoBtn}>
            Update Profile Photo
          </Button>
          <FormField label="Full Name" value={name} onChangeText={setName} />
          <FormField
            label="Mobile Number"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <FormField
            label="Workshop Name"
            value={workshopName}
            onChangeText={setWorkshopName}
          />
          <FormField label="Address" value={address} onChangeText={setAddress} multiline />
          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <FormField label="Service City" value={city} onChangeText={setCity} />
            </View>
            <View style={styles.halfField}>
              <FormField
                label="Radius (km)"
                value={radiusKm}
                onChangeText={setRadiusKm}
                keyboardType="numeric"
              />
            </View>
          </View>
          <FormField
            label="Experience (Years)"
            value={experience}
            onChangeText={setExperience}
            keyboardType="numeric"
          />

          <Text variant="labelLarge" style={styles.label}>
            Specializations
          </Text>
          <View style={styles.chipRow}>
            {BREAKDOWN_CATEGORIES.map((c) => (
              <Chip
                key={c.value}
                selected={specialization.includes(c.value)}
                onPress={() => toggleItem(setSpecialization, c.value)}
              >
                {c.label}
              </Chip>
            ))}
          </View>

          <Text variant="labelLarge" style={styles.label}>
            Service Types
          </Text>
          <View style={styles.chipRow}>
            {SERVICE_TYPES.map((s) => (
              <Chip
                key={s.value}
                selected={serviceTypes.includes(s.value)}
                onPress={() => toggleItem(setServiceTypes, s.value)}
              >
                {s.label}
              </Chip>
            ))}
          </View>

          <Text variant="labelLarge" style={styles.label}>
            Vehicle Types
          </Text>
          <View style={styles.chipRow}>
            {VEHICLE_TYPES.map((v) => (
              <Chip
                key={v.value}
                selected={vehicleTypes.includes(v.value)}
                onPress={() => toggleItem(setVehicleTypes, v.value)}
              >
                {v.label}
              </Chip>
            ))}
          </View>

          {serverError ? <HelperText type="error">{serverError}</HelperText> : null}
          {successMsg ? (
            <HelperText type="info" style={styles.successText}>
              {successMsg}
            </HelperText>
          ) : null}

          <Button
            mode="contained"
            onPress={handleSave}
            loading={saving}
            disabled={saving}
            contentStyle={styles.btnContent}
            style={styles.saveBtn}
          >
            Save Mechanic Profile
          </Button>
        </Card.Content>
      </Card>

      <Button
        mode="outlined"
        icon="cog"
        onPress={() => navigation.navigate('Settings')}
        contentStyle={styles.btnContent}
        style={styles.logoutBtn}
      >
        Settings & Permissions
      </Button>

      <Button
        mode="outlined"
        textColor={COLORS.emergency}
        onPress={signOut}
        contentStyle={styles.btnContent}
        style={styles.logoutBtn}
      >
        Sign Out
      </Button>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    gap: SPACING.xs,
    marginBottom: SPACING.lg,
  },
  avatar: {
    backgroundColor: COLORS.primary,
  },
  name: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
  },
  remarks: {
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  photoBtn: {
    marginBottom: SPACING.md,
  },
  rowFields: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  halfField: {
    flex: 1,
  },
  label: {
    color: COLORS.textPrimary,
    marginTop: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  successText: {
    color: COLORS.success,
  },
  saveBtn: {
    marginTop: SPACING.md,
  },
  logoutBtn: {
    marginTop: SPACING.lg,
    borderColor: COLORS.emergency,
  },
  btnContent: {
    minHeight: 48,
  },
});
