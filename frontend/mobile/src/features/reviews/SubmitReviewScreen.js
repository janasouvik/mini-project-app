import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, IconButton, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import { COLORS, SPACING } from '../../constants/theme';
import { submitReview } from '../../services/billingReviewService';
import { extractErrorMessage } from '../../services/apiClient';

export default function SubmitReviewScreen({ navigation, route }) {
  const { requestId, mechanicName, requestCode } = route.params;
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError('');
    setSubmitting(true);
    try {
      await submitReview({
        serviceRequestId: requestId,
        rating,
        comment: comment.trim(),
      });
      navigation.goBack();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to submit review'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <Card style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.title}>
            Rate Your Service ({requestCode})
          </Text>
          {mechanicName ? (
            <Text variant="bodyMedium" style={styles.muted}>
              Mechanic: {mechanicName}
            </Text>
          ) : null}

          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <IconButton
                key={star}
                icon={star <= rating ? 'star' : 'star-outline'}
                iconColor={star <= rating ? COLORS.warning : COLORS.textSecondary}
                size={36}
                onPress={() => setRating(star)}
              />
            ))}
          </View>
          <Text variant="labelLarge" style={styles.ratingLabel}>
            {rating} out of 5 stars
          </Text>

          <FormField
            label="Review Comment (Optional)"
            value={comment}
            onChangeText={setComment}
            multiline
            numberOfLines={4}
            placeholder="Share how quickly the mechanic arrived and quality of repair"
          />

          {error ? <HelperText type="error">{error}</HelperText> : null}

          <Button
            mode="contained"
            onPress={handleSubmit}
            loading={submitting}
            disabled={submitting}
            contentStyle={styles.btnContent}
            style={styles.submitBtn}
          >
            Submit Review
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
  title: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  muted: {
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: SPACING.md,
  },
  ratingLabel: {
    textAlign: 'center',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  submitBtn: {
    marginTop: SPACING.md,
  },
  btnContent: {
    minHeight: 48,
  },
});
