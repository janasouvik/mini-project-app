import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { getMechanicReviews } from '../../services/billingReviewService';
import { extractErrorMessage } from '../../services/apiClient';

export default function MechanicReviewsScreen() {
  const { user } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadReviews = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const list = user?._id ? await getMechanicReviews(user._id) : [];
        setReviews(list);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load reviews'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?._id]
  );

  useFocusEffect(
    useCallback(() => {
      loadReviews();
    }, [loadReviews])
  );

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading customer reviews..." />
      </ScreenContainer>
    );
  }

  if (error) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={() => loadReviews()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll={false}>
      {reviews.length === 0 ? (
        <EmptyView
          icon="star-outline"
          title="No reviews yet"
          message="Customer ratings and feedback after completed jobs will appear here."
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadReviews(true)} />
          }
        >
          {reviews.map((r) => (
            <Card key={r._id} style={styles.card}>
              <Card.Content style={styles.cardContent}>
                <View style={styles.rowBetween}>
                  <Text variant="titleSmall" style={styles.name}>
                    {r.customerId?.name || 'Customer'}
                  </Text>
                  <Text variant="labelLarge" style={styles.stars}>
                    {'★'.repeat(r.rating)} ({r.rating}/5)
                  </Text>
                </View>
                {r.comment ? (
                  <Text variant="bodyMedium" style={styles.comment}>
                    {r.comment}
                  </Text>
                ) : null}
                <Text variant="bodySmall" style={styles.date}>
                  {new Date(r.createdAt).toLocaleDateString()}
                </Text>
              </Card.Content>
            </Card>
          ))}
        </ScrollView>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: SPACING.sm,
    paddingBottom: SPACING.xxl,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  cardContent: {
    gap: SPACING.xs,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  name: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  stars: {
    color: COLORS.warning,
    fontWeight: '700',
  },
  comment: {
    color: COLORS.textPrimary,
  },
  date: {
    color: COLORS.textSecondary,
  },
});
