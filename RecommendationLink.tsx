import { localize } from './language';
import React from 'react';
import { Alert, Linking, Text, TouchableOpacity } from 'react-native';

export default function RecommendationLink({ name, brand }: { name: string; brand: string }) {
  const query = [brand, name, 'resmi ürün sayfası'].filter(Boolean).join(' ');
  const url = 'https://www.google.com/search?q=' + encodeURIComponent(query);

  return (
    <TouchableOpacity accessibilityRole="link" accessibilityLabel={name + ' ürününü web’de ara'}
      style={{ minHeight: 44, justifyContent: 'center' }}
      onPress={() => void Linking.openURL(url).catch(() => Alert.alert(localize("Bağlantı açılamadı.", "Could not open the link.")))}>
      <Text style={{ color: '#69318A', fontWeight: '700' }}>{localize("Ürünü gör · Web’de ara ↗", "View Product · Search the Web ↗")}</Text>
    </TouchableOpacity>
  );
}
