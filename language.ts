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
  'Kategori': 'Category', 'Renk': 'Color', 'Mevsim': 'Season', 'Tüm Mevsimler': 'All Seasons',
  'Siyah': 'Black', 'Beyaz': 'White', 'Bej': 'Beige', 'Kahverengi': 'Brown', 'Gri': 'Gray',
  'Mavi': 'Blue', 'Yeşil': 'Green', 'Kırmızı': 'Red', 'Mor': 'Purple',
  'Renk Uyumu': 'Color Match', 'Stil Filtresi': 'Style Filter', 'Alternatifler': 'Alternatives',
  'Hava Durumu': 'Weather', 'Ortam Seç': 'Choose Occasion',
  'Parçalar': 'Items', 'Kombinler': 'Outfits', 'Ana Sayfa': 'Home', 'Gardırop': 'Wardrobe', 'Genel Bakış': 'Overview',
  'Stil': 'Style', 'Güzellik': 'Beauty', 'AI Tercihlerim': 'My AI Preferences',
  'Karma': 'Combination', 'Kıvırcık': 'Curly', 'Kalın telli': 'Coarse',
  'Kumral': 'Light brown', 'Belirtilmedi': 'Not specified', 'Henüz belirtilmedi': 'Not specified',
  'Emin değilim': 'Not sure', 'Sportif': 'Sporty',
  'Duruma göre': 'Depends on the occasion', 'Karışık': 'Mixed',
  'Serin & Modern': 'Cool & Modern', 'Canlı & Enerjik': 'Bright & Energetic',
  'Klasik Tonlar': 'Classic Tones', 'Kahve & Sıcak': 'Brown & Warm',
  'Nötr & Doğal': 'Neutral & Natural', 'Soft & Pastel': 'Soft & Pastel',
  'Hayır': 'No', 'Evet': 'Yes', 'Sivilce': 'Acne',
  'Siyah nokta / Gözenek': 'Blackheads / Pores', 'Leke görünümü': 'Dark spots',
  'Matlık': 'Dullness', 'Kuru': 'Dry', 'Yıpranmış': 'Damaged',
  'Elektriklenen': 'Frizzy', 'İşlem görmüş': 'Chemically treated',
  'Değişiyor': 'Varies', 'Doğal': 'Natural', 'Nötr': 'Neutral',
  'İlkbahar': 'Spring', 'Yaz': 'Summer', 'Sonbahar': 'Fall', 'Kış': 'Winter', 'Dört Mevsim': 'All seasons',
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
export const localizeLabel = (label: string, english?: string) => language === 'en' ? english ?? englishLabels[label] ?? label : label;
export const localize = (tr: string, en: string) => language === 'en' ? en : tr;
