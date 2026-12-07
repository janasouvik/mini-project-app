import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Button, Card, HelperText, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import { COLORS, SPACING } from '../../constants/theme';
import { updateJobStatus } from '../../services/mechanicService';
import { extractErrorMessage } from '../../services/apiClient';

export default function CompleteJobScreen({ navigation, route }) {
  const { job } = route.params;
  const [workPerformed, setWorkPerformed] = useState('');
  const [finalCost, setFinalCost] = useState('');
  const [servicePhotos, setServicePhotos] = useState([]);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      setServicePhotos((prev) => [...prev.slice(0, 4), result.assets[0].uri]);
    }
  };

  const validate = () => {
    const next = {};
    if (workPerformed.trim().length < 3) {
      next.workPerformed = 'Describe the work performed (min 3 chars)';
    }
    const amt = Number(finalCost);
    if (finalCost === '' || Number.isNaN(amt) || amt < 0) {
      next.finalCost = 'Enter a valid service charge amount (0 or more)';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleComplete = async () => {
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await updateJobStatus(job._id, {
        status: 'completed',
        workPerformed: workPerformed.trim(),
        finalCost: Number(finalCost),
        servicePhotos,
        note: 'Job completed by mechanic',
      });
      navigation.navigate('MechanicTabs', { screen: 'Jobs' });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Failed to complete job'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <Text variant="titleMedium" style={styles.subtitle}>
        Job {job.requestCode}
      </Text>

      <Card style={styles.card}>
        <Card.Content>
          <FormField
            label="Work Performed"
            value={workPerformed}
            onChangeText={setWorkPerformed}
            error={errors.workPerformed}
            multiline
            numberOfLines={4}
            placeholder="Describe repairs, parts replaced, or diagnostics performed"
          />

          <FormField
            label="Total Service Charges (₹)"
            value={finalCost}
            onChangeText={setFinalCost}
            error={errors.finalCost}
            keyboardType="numeric"
            placeholder="500"
          />

          <Button mode="outlined" icon="camera" onPress={pickPhoto} style={styles.photoBtn}>
            Add Service Photo ({servicePhotos.length}/5)
          </Button>

          {serverError ? (
            <HelperText type="error" visible style={styles.serverError}>
              {serverError}
            </HelperText>
          ) : null}

          <Button
            mode="contained"
            buttonColor={COLORS.success}
            onPress={handleComplete}
            loading={submitting}
            disabled={submitting}
            contentStyle={styles.btnContent}
            style={styles.submitBtn}
          >
            Submit Completion & Bill
          </Button>
        </Card.Content>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  subtitle: {
    color: COLORS.primaryDark,
    fontWeight: '700',
    marginBottom: SPACING.md,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  photoBtn: {
    marginTop: SPACING.sm,
  },
  serverError: {
    marginTop: SPACING.sm,
  },
  submitBtn: {
    marginTop: SPACING.lg,
  },
  btnContent: {
    minHeight: 48,
  },
});
