import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Avatar, Button, Card, HelperText, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import StatusBadge from '../../components/StatusBadge';
import { COLORS, SPACING } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { updateCustomerProfile } from '../../services/customerService';
import { extractErrorMessage } from '../../services/apiClient';

export default function CustomerProfileScreen({ navigation }) {
  const { user, refreshProfile, signOut } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [profileImage, setProfileImage] = useState(user?.profileImage || null);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [saving, setSaving] = useState(false);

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
    const next = {};
    if (name.trim().length < 2) next.name = 'Name must be at least 2 characters';
    if (!/^\+?[0-9]{10,15}$/.test(phone.trim())) {
      next.phone = 'Valid mobile number (10-15 digits) is required';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      await updateCustomerProfile({
        name: name.trim(),
        phone: phone.trim(),
        profileImage,
      });
      await refreshProfile();
      setSuccessMsg('Profile updated successfully');
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSaving(false);
    }
  };

  const initials = (user?.name || 'C')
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
        <Text variant="bodySmall" style={styles.email}>
          {user?.email}
        </Text>
        <StatusBadge label="CUSTOMER ACCOUNT" tone="info" />
      </View>

      <Card style={styles.card}>
        <Card.Content>
          <Button mode="outlined" icon="camera" onPress={pickPhoto} style={styles.photoBtn}>
            Change Profile Photo
          </Button>
          <FormField
            label="Full Name"
            value={name}
            onChangeText={setName}
            error={errors.name}
          />
          <FormField
            label="Mobile Number"
            value={phone}
            onChangeText={setPhone}
            error={errors.phone}
            keyboardType="phone-pad"
          />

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
            Save Profile
          </Button>
        </Card.Content>
      </Card>

      <Button
        mode="outlined"
        icon="alert-circle-outline"
        onPress={() => navigation.navigate('Complaints')}
        contentStyle={styles.btnContent}
        style={styles.logoutBtn}
      >
        My Complaints & Support Tickets
      </Button>

      <Button
        mode="outlined"
        icon="lifebuoy"
        onPress={() => navigation.navigate('HelpAndOfflineGuides')}
        contentStyle={styles.btnContent}
        style={styles.logoutBtn}
      >
        Help & Offline Emergency Guides
      </Button>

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
  email: {
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  photoBtn: {
    marginBottom: SPACING.md,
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
