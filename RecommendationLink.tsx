import React from 'react';
import { Alert, Linking, Text, TouchableOpacity } from 'react-native';

export default function RecommendationLink({ name, brand }: { name: string; brand: string }) {
  const query = [brand, name, 'resmi ürün sayfası'].filter(Boolean).join(' ');
  const url = 'https://www.google.com/search?q=' + encodeURIComponent(query);

  return (
    <TouchableOpacity accessibilityRole="link" accessibilityLabel={name + ' ürününü web’de ara'}
      style={{ minHeight: 44, justifyContent: 'center' }}
      onPress={() => void Linking.openURL(url).catch(() => Alert.alert('Bağlantı açılamadı.'))}>
      <Text style={{ color: '#69318A', fontWeight: '700' }}>Ürünü gör · Web’de ara ↗</Text>
    </TouchableOpacity>
  );
}
