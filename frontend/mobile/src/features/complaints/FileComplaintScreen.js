import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Card, HelperText, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import { COLORS, SPACING } from '../../constants/theme';
import { createComplaint } from '../../services/billingReviewService';
import { extractErrorMessage } from '../../services/apiClient';

export default function FileComplaintScreen({ navigation, route }) {
  const serviceRequestId = route.params?.serviceRequestId || null;
  const requestCode = route.params?.requestCode || null;

  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next = {};
    if (subject.trim().length < 5) next.subject = 'Subject must be at least 5 characters';
    if (description.trim().length < 10) {
      next.description = 'Description must be at least 10 characters';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await createComplaint({
        serviceRequestId,
        subject: subject.trim(),
        description: description.trim(),
      });
      navigation.goBack();
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Failed to submit complaint'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <Card style={styles.card}>
        <Card.Content>
          {requestCode ? (
            <Text variant="labelLarge" style={styles.ref}>
              Linked Service Request: {requestCode}
            </Text>
          ) : null}

          <FormField
            label="Subject"
            value={subject}
            onChangeText={setSubject}
            error={errors.subject}
            placeholder="Brief summary of the issue"
          />
          <FormField
            label="Complaint Description"
            value={description}
            onChangeText={setDescription}
            error={errors.description}
            multiline
            numberOfLines={5}
            placeholder="Provide full details so our admin team can investigate"
          />

          {serverError ? <HelperText type="error">{serverError}</HelperText> : null}

          <Button
            mode="contained"
            buttonColor={COLORS.emergency}
            onPress={handleSubmit}
            loading={submitting}
            disabled={submitting}
            contentStyle={styles.btnContent}
            style={styles.submitBtn}
          >
            Submit Complaint
          </Button>
        </Card.Content>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  ref: {
    color: COLORS.primaryDark,
    marginBottom: SPACING.md,
  },
  submitBtn: {
    marginTop: SPACING.md,
  },
  btnContent: {
    minHeight: 48,
  },
});
