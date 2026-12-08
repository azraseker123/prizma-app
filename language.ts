import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

type Language = 'tr' | 'en';
const key = 'prizma:language';
let language: Language = 'tr';
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export const getLanguage = () => language;
export const useLanguage = () => useSyncExternalStore(subscribe, getLanguage);
function update(next: Language) {
  language = next;
  listeners.forEach(listener => listener());
}
void AsyncStorage.getItem(key).then(value => {
  if (value === 'en' && language === 'tr' && !changed) update('en');
}).catch(() => {});
let changed = false;
export function setLanguage(next: Language) {
  changed = true;
  update(next);
  void AsyncStorage.setItem(key, next).catch(() => {});
}
const englishLabels: Record<string, string> = {
  'Kombin': 'Outfit', 'Valiz AI': 'Packing AI', 'Stil Takvimi': 'Style Calendar',
  'Stil Editörü': 'Style Editor', 'Akıllı Eşleştirme': 'Smart Matching',
  'Üst': 'Tops', 'Alt': 'Bottoms', 'Dış': 'Outerwear', 'Ayakkabı': 'Shoes',
  'Çanta': 'Bags', 'Aksesuar': 'Accessories', 'Üst Giyim': 'Tops', 'Alt Giyim': 'Bottoms',
  'Dış Giyim': 'Outerwear', 'Elbise': 'Dresses', 'Diğer': 'Other',
  'Cilt Bakımı': 'Skincare', 'Saç Bakımı': 'Hair Care', 'Makyaj': 'Makeup',
  'Sabah': 'Morning', 'Akşam': 'Evening', 'Her İkisi': 'Both',
  'Tümü': 'All', '500 TL altı': 'Under ₺500', '500–1000 TL': '₺500–1,000',
  '1000 TL üzeri': 'Over ₺1,000',
  'Nemlendirme': 'Hydration', 'Sivilce & Komedon': 'Acne & clogged pores',
  'Güneş Koruması': 'Sun protection', 'Hassasiyet': 'Sensitivity',
  'Cilt Bariyeri': 'Skin barrier', 'Leke Görünümü': 'Dark spots',
  'Saç Derisi': 'Scalp care', 'Yıpranma': 'Damage', 'Bukle Belirginliği': 'Curl definition',
  'Hacim': 'Volume', 'Isı Koruması': 'Heat protection', 'Günlük Makyaj': 'Everyday makeup',
  'Ten Ürünleri': 'Complexion products', 'Dudak': 'Lips', 'Göz Makyajı': 'Eye makeup',
  'Kalıcılık': 'Long wear', 'Doğal Görünüm': 'Natural look',
  'Klasik': 'Classic', 'Rahat': 'Casual', 'Şık': 'Dressy', 'Spor': 'Sporty',
};
export const localizeLabel = (label: string) => language === 'en' ? englishLabels[label] ?? label : label;
export const localize = (tr: string, en: string) => language === 'en' ? en : tr;
