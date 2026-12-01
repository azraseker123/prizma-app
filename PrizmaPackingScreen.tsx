import React, { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import PrizmaLineIcon from './PrizmaLineIcon';
import { PRIZMA as P } from './prizmaTheme';
import { supabase } from './supabase';

type Props = { userId: string; onBack: () => void; onOpenWardrobe: () => void };
type Look = { name: string; description: string; itemIds: string[]; pieces: string[] };
type Plan = { destination: string; days: number; looks: Look[]; packingList: string[] };

export default function PrizmaPackingScreen({ userId, onBack, onOpenWardrobe }: Props) {
  const [destination, setDestination] = useState('');
  const [duration, setDuration] = useState('');
  const [details, setDetails] = useState('');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [packed, setPacked] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [needsClothes, setNeedsClothes] = useState(false);
  const [loading, setLoading] = useState(false);
  const generating = useRef(false);

  async function generatePlan() {
    if (generating.current) return;
    const place = destination.trim();
    const days = Number(duration);
    if (!place || !/^\d{1,2}$/.test(duration) || days < 1 || days > 30) {
      setError('Seyahat yerini ve 1–30 arasında bir gün sayısı yaz.');
      return;
    }
    generating.current = true;
    setLoading(true);
    setError('');
    setNeedsClothes(false);
    setPlan(null);
    setPacked([]);

    try {
      const { data: wardrobe, error: wardrobeError } = await supabase
        .from('wardrobe_items')
        .select('id,name')
        .eq('user_id', userId);
      if (wardrobeError) throw wardrobeError;
      const names = new Map((wardrobe ?? []).map(item => [String(item.id), String(item.name)]));
      if (names.size < 2) {
        setNeedsClothes(true);
        setError('Kombin önerebilmem için gardırobuna en az iki parça ekle.');
        return;
      }

      const { data, error: generationError } = await supabase.functions.invoke('generate-outfits', {
        body: {
          occasion: [place, days + ' günlük seyahat', details.trim()].filter(Boolean).join(' · '),
          style: 'Valize az parça koyarak seyahat için tekrar kullanılabilen, birbiriyle uyumlu kombinler öner. Bilinmeyen hava koşullarını varsayma.',
        },
      });
      if (generationError || data?.error) throw generationError ?? new Error(data.error);

      const looks: Look[] = [];
      for (const look of Array.isArray(data?.outfits) ? data.outfits : []) {
        if (looks.length >= Math.min(3, days)) break;
        if (typeof look?.name !== 'string' || typeof look.description !== 'string' || !Array.isArray(look.item_ids)) continue;
        const itemIds = [...new Set<string>(look.item_ids.filter((id: unknown) => typeof id === 'string' && names.has(id)))];
        if (itemIds.length >= 2) {
          const pieces = itemIds.map(id => names.get(id) ?? id);
          looks.push({ name: look.name, description: look.description, itemIds, pieces });
        }
      }
      if (!looks.length) {
        setError('Uygun kombin bulunamadı. Seyahat ayrıntılarını değiştirip tekrar dene.');
        return;
      }

      const clothes = [...new Set(looks.flatMap(look => look.itemIds))].map(id => names.get(id) ?? id);
      const essentials = ['İç çamaşırı ve çorap', 'Pijama', 'Diş fırçası ve bakım ürünleri', 'Şarj aleti', 'Kimlik ve seyahat belgeleri'];
      setPlan({ destination: place, days, looks, packingList: [...new Set([...clothes, ...essentials])] });
    } catch {
      setError('Valiz planı hazırlanamadı. Bağlantını kontrol edip tekrar dene.');
    } finally {
      generating.current = false;
      setLoading(false);
    }
  }

  return (
    <View style={s.page}>
      <TouchableOpacity onPress={onBack} accessibilityRole="button"><Text style={s.link}>‹ Geri</Text></TouchableOpacity>
      <PrizmaLineIcon name="suitcase" size={36}/>
      <Text style={s.heading}>Valiz AI</Text>
      <Text style={s.body}>Seyahatine uygun kombinler ve işaretleyebileceğin bir valiz listesi hazırla.</Text>
      <Text style={s.label}>Nereye gidiyorsun?</Text>
      <TextInput accessibilityLabel="Seyahat yeri" style={s.input} value={destination} onChangeText={setDestination} maxLength={70} placeholder="Örn. İzmir" editable={!loading}/>
      <Text style={s.label}>Kaç gün kalacaksın?</Text>
      <TextInput accessibilityLabel="Gün sayısı" style={s.input} value={duration} onChangeText={setDuration} keyboardType="number-pad" maxLength={2} placeholder="Örn. 3" editable={!loading}/>
      <Text style={s.label}>Etkinlikler ve hava durumu (isteğe bağlı)</Text>
      <TextInput accessibilityLabel="Seyahat ayrıntıları" style={s.input} value={details} onChangeText={setDetails} maxLength={180} placeholder="Örn. Akşam yemeği ve yağmurlu hava" editable={!loading} multiline/>
      <TouchableOpacity style={s.button} accessibilityRole="button" disabled={loading} onPress={() => void generatePlan()}>
        {loading ? <ActivityIndicator color={P.white}/> : <Text style={s.buttonText}>Valiz Planı Oluştur</Text>}
      </TouchableOpacity>
      {!!error && <Text accessibilityRole="alert" style={s.body}>{error}</Text>}
      {needsClothes && <TouchableOpacity onPress={onOpenWardrobe} accessibilityRole="button"><Text style={s.link}>Gardırobu Aç ›</Text></TouchableOpacity>}
      {plan && <>
        <Text style={s.heading}>{plan.destination} · {plan.days} gün</Text>
        <Text style={s.label}>Gardırobundan kombin önerileri</Text>
        {plan.looks.map((look, index) => (
          <View key={index} style={s.card}>
            <Text style={s.label}>{look.name}</Text>
            <Text style={s.body}>{look.pieces.join(' · ')}</Text>
            <Text style={s.body}>{look.description}</Text>
          </View>
        ))}
        <Text style={s.label}>Valiz listesi · {packed.length}/{plan.packingList.length}</Text>
        {plan.packingList.map(item => {
          const checked = packed.includes(item);
          return (
            <TouchableOpacity key={item} style={s.card} accessibilityRole="checkbox" accessibilityState={{ checked }}
              onPress={() => setPacked(current => current.includes(item) ? current.filter(value => value !== item) : [...current, item])}>
              <Text style={s.body}>{checked ? '✓' : '□'}  {item}</Text>
            </TouchableOpacity>
          );
        })}
      </>}
    </View>
  );
}

const s = StyleSheet.create({
  page: { gap: 11, paddingBottom: 32 },
  heading: { color: P.ink, fontSize: 24, fontWeight: '700' },
  body: { color: P.muted, fontSize: 14, lineHeight: 21 },
  label: { color: P.ink, fontSize: 14, fontWeight: '700' },
  link: { color: P.purple, fontWeight: '700', paddingVertical: 12 },
  input: { color: P.ink, borderColor: P.border, borderWidth: 1, borderRadius: 13, minHeight: 48, padding: 12 },
  button: { backgroundColor: P.purple, borderRadius: 13, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: P.white, fontWeight: '700' },
  card: { borderColor: P.border, borderWidth: 1, borderRadius: 13, padding: 12, gap: 4 },
});
