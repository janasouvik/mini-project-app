import React from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';
import { COLORS, SPACING } from '../constants/theme';

export default function FormField({
  label,
  value,
  onChangeText,
  error,
  secureTextEntry = false,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  multiline = false,
  numberOfLines = 1,
  placeholder,
  right,
  editable = true,
}) {
  return (
    <View style={styles.wrapper}>
      <TextInput
        label={label}
        value={value}
        onChangeText={onChangeText}
        mode="outlined"
        error={Boolean(error)}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        multiline={multiline}
        numberOfLines={numberOfLines}
        placeholder={placeholder}
        right={right}
        editable={editable}
        outlineColor={COLORS.border}
        activeOutlineColor={COLORS.primary}
        style={styles.input}
      />
      {error ? (
        <HelperText type="error" visible={Boolean(error)} style={styles.helper}>
          {error}
        </HelperText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: SPACING.sm,
  },
  input: {
    backgroundColor: COLORS.surface,
  },
  helper: {
    paddingHorizontal: 0,
  },
});
