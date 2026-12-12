import { getLanguage, localize } from './language';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import PrizmaLineIcon from './PrizmaLineIcon';
import { PRIZMA as P } from './prizmaTheme';
import { supabase } from './supabase';

type Props = { userId: string; onBack: () => void; onOpenWardrobe: () => void };
type Piece = { id: string; name: string; imageUrl?: string };
type Look = { name: string; description: string; pieces: Piece[] };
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
      setError(localize("Seyahat yerini ve 1–30 arasında bir gün sayısı yaz.", "Enter a destination and a trip length of 1–30 days."));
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
        .select('id,name,image_path')
        .eq('user_id', userId);
      if (wardrobeError) throw wardrobeError;
      const items = new Map((wardrobe ?? []).map(item => [String(item.id), item]));
      if (items.size < 2) {
        setNeedsClothes(true);
        setError(localize("Kombin önerebilmem için gardırobuna en az iki parça ekle.", "Add at least two wardrobe items to get outfit suggestions."));
        return;
      }

      const { data, error: generationError } = await supabase.functions.invoke('generate-outfits', {
        body: { language: getLanguage(),
          occasion: [place, days + ' günlük seyahat', details.trim()].filter(Boolean).join(' · '),
          style: 'Valize az parça koyarak seyahat için tekrar kullanılabilen, birbiriyle uyumlu kombinler öner. Bilinmeyen hava koşullarını varsayma.',
        },
      });
      if (generationError || data?.error) throw generationError ?? new Error(data.error);

      const looks: Look[] = [];
      for (const look of Array.isArray(data?.outfits) ? data.outfits : []) {
        if (looks.length >= Math.min(3, days)) break;
        if (typeof look?.name !== 'string' || typeof look.description !== 'string' || !Array.isArray(look.item_ids)) continue;
        const itemIds = [...new Set<string>(look.item_ids.filter((id: unknown) => typeof id === 'string' && items.has(id)))];
        if (itemIds.length >= 2) {
          const pieces = itemIds.map(id => ({ id, name: String(items.get(id)?.name || 'Gardırop parçası') }));
          looks.push({ name: look.name, description: look.description, pieces });
        }
      }
      if (!looks.length) {
        setError(localize("Uygun kombin bulunamadı. Seyahat ayrıntılarını değiştirip tekrar dene.", "No matching outfits found. Update your trip details and try again."));
        return;
      }

      const pieces = looks.flatMap(look => look.pieces);
      const paths = [...new Set(pieces.map(piece => items.get(piece.id)?.image_path))]
        .filter((path): path is string => typeof path === 'string' && path.length > 0);
      if (paths.length) {
        const signedUrls = await supabase.storage.from('wardrobe').createSignedUrls(paths, 3600)
          .then(({ data }) => data ?? [], () => []);
        const urlsByPath = new Map(signedUrls.map(photo => [photo.path, photo.signedUrl]));
        for (const piece of pieces) {
          piece.imageUrl = urlsByPath.get(items.get(piece.id)?.image_path) || undefined;
        }
      }
      const clothes = pieces.map(piece => piece.name);
      const essentials = ['İç çamaşırı ve çorap', 'Pijama', 'Diş fırçası ve bakım ürünleri', 'Şarj aleti', 'Kimlik ve seyahat belgeleri'];
      setPlan({ destination: place, days, looks, packingList: [...new Set([...clothes, ...essentials])] });
    } catch {
      setError(localize("Valiz planı hazırlanamadı. Bağlantını kontrol edip tekrar dene.", "Could not create your packing plan. Check your connection and try again."));
    } finally {
      generating.current = false;
      setLoading(false);
    }
  }

  return (
    <View style={s.page}>
      <TouchableOpacity onPress={onBack} accessibilityRole="button"><Text style={s.link}>{localize("‹ Geri", "‹ Back")}</Text></TouchableOpacity>
      <PrizmaLineIcon name="suitcase" size={36}/>
      <Text style={s.heading}>{localize("Valiz AI", "Packing AI")}</Text>
      <Text style={s.body}>{localize("Seyahatine uygun kombinler ve işaretleyebileceğin bir valiz listesi hazırla.", "Plan outfits for your trip and create a packing checklist.")}</Text>
      <Text style={s.label}>{localize("Nereye gidiyorsun?", "Where are you going?")}</Text>
      <TextInput accessibilityLabel="Seyahat yeri" style={s.input} value={destination} onChangeText={setDestination} maxLength={70} placeholder={localize("Örn. İzmir", "E.g. London")} editable={!loading}/>
      <Text style={s.label}>{localize("Kaç gün kalacaksın?", "How many days will you stay?")}</Text>
      <TextInput accessibilityLabel={localize("Gün sayısı", "Number of days")} style={s.input} value={duration} onChangeText={setDuration} keyboardType="number-pad" maxLength={2} placeholder={localize("Örn. 3", "E.g. 3")} editable={!loading}/>
      <Text style={s.label}>{localize("Etkinlikler ve hava durumu (isteğe bağlı)", "Events and weather (optional)")}</Text>
      <TextInput accessibilityLabel={localize("Seyahat ayrıntıları", "Trip details")} style={s.input} value={details} onChangeText={setDetails} maxLength={180} placeholder={localize("Örn. Akşam yemeği ve yağmurlu hava", "E.g. dinner and rainy weather")} editable={!loading} multiline/>
      <TouchableOpacity style={s.button} accessibilityRole="button" disabled={loading} onPress={() => void generatePlan()}>
        {loading ? <ActivityIndicator color={P.white}/> : <Text style={s.buttonText}>{localize("Valiz Planı Oluştur", "Create Packing Plan")}</Text>}
      </TouchableOpacity>
      {!!error && <Text accessibilityRole="alert" style={s.body}>{error}</Text>}
      {needsClothes && <TouchableOpacity onPress={onOpenWardrobe} accessibilityRole="button"><Text style={s.link}>{localize("Gardırobu Aç ›", "Open Wardrobe ›")}</Text></TouchableOpacity>}
      {plan && <>
        <Text style={s.heading}>{plan.destination} · {localize(`${plan.days} gün`, `${plan.days} ${plan.days === 1 ? "day" : "days"}`)}</Text>
        <Text style={s.label}>{localize("Gardırobundan kombin önerileri", "Outfit ideas from your wardrobe")}</Text>
        {plan.looks.map((look, index) => (
          <View key={index} style={s.card}>
            <Text style={s.label}>{look.name}</Text>
            <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.pieceStrip}>
              {look.pieces.map(piece => <PackingPiece key={piece.id} piece={piece}/>)}
            </ScrollView>
            <Text style={s.body}>{look.description}</Text>
          </View>
        ))}
        <Text style={s.label}>{localize("Valiz listesi", "Packing list")} · {packed.length}/{plan.packingList.length}</Text>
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

function PackingPiece({ piece }: { piece: Piece }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  return (
    <View style={s.piece}>
      <View style={s.piecePhoto}>
        {piece.imageUrl && failedUrl !== piece.imageUrl
          ? <Image source={{ uri: piece.imageUrl }} style={s.image} resizeMode="contain"
              onError={() => setFailedUrl(piece.imageUrl)}/>
          : <PrizmaLineIcon name="hanger" size={32}/>}
      </View>
      <Text style={s.pieceName} numberOfLines={2} accessibilityLabel={piece.name}>{piece.name}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  pieceStrip: { gap: 8, paddingVertical: 6 },
  piece: { width: 88, gap: 5 },
  piecePhoto: { width: 88, height: 96, borderRadius: 10, backgroundColor: '#F6F0F8', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  pieceName: { color: P.ink, fontSize: 12, lineHeight: 16 },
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
