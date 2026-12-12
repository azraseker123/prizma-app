import { localizeLabel, localize, getLanguage } from './language';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PrizmaLineIcon from './PrizmaLineIcon';
import RecommendationLink from './RecommendationLink';
import { addRoutineItem, removeRoutineItem, type RoutinePeriod } from './RoutineStore';
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  ScrollView, ActivityIndicator, StyleSheet, Modal, Keyboard,
} from 'react-native';
import { supabase } from './supabase';

type Props = { userId: string; initialCategory?: 'skin' | 'hair' | 'makeup' };

type Product = {
  name: string;
  brand: string;
  reason: string;
  caution: string;
};

type Advice = {
  introduction: string;
  products: Product[];
  disclaimer?: string;
  unavailable?: boolean;
};

export default function BeautyAdviceScreen({ userId, initialCategory = 'skin' }: Props) {
  const [category, setCategory] = useState<'skin' | 'hair' | 'makeup'>(initialCategory);
  const budgetLabel = (value: string) => localizeLabel(value, {
    '500 TL altı': 'Under US$25', '500–1000 TL': 'US$25–50', '1000 TL üzeri': 'Over US$50',
  }[value]);
  const [budget,setBudget]=useState<'Tümü'|'500 TL altı'|'500–1000 TL'|'1000 TL üzeri'>('Tümü');
  const [expandedRecommendation,setExpandedRecommendation]=useState<number|null>(null);
  const [concern, setConcern] = useState('');
  const [loading, setLoading] = useState(false);
  const historyKey = 'prizma:beauty-advice:' + userId;
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<{ id: number; question: string; category: typeof category; budget: typeof budget; advice: Advice }[]>([]);
  const [resultQuestion, setResultQuestion] = useState('');
  const openHistory = async () => {
    try {
      const rows = await AsyncStorage.getItem(historyKey);
      setHistory(rows ? JSON.parse(rows) : []);
      setHistoryOpen(true);
    } catch {
      setMessage(localize("Öneri geçmişi açılamadı.", "Could not open recommendation history."));
    }
  };
  const [followUp, setFollowUp] = useState('');
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [routinePeriod, setRoutinePeriod] = useState<RoutinePeriod>('Akşam');
  const [routineSaved, setRoutineSaved] = useState<string[]>([]);
  const [routinePicker,setRoutinePicker]=useState<number|null>(null);
  const analyze = async (reply?: string) => {
    if (loading) return;

    if (!concern.trim()) {
      setMessage(localize("Önce neye ihtiyacın olduğunu yaz.", "First, tell us what you need."));
      return;
    }

    setLoading(true);
    setMessage('');
    if (!reply) setAdvice(null);
    setSaved([]);
    setRoutineSaved([]);

    try {
      const { data, error } = await supabase.functions.invoke(
        'beauty-advisor',
        { body: { language: getLanguage(),  category, concern: [concern.trim(),budget!=='Tümü'?localize('Bütçem: ', 'My budget: ') + budgetLabel(budget):''].filter(Boolean).join('. '),
          ...(reply && advice ? { history: [
            { role: 'user', text: concern.trim() },
            { role: 'assistant', text: advice.introduction },
            { role: 'user', text: reply },
          ] } : {}) } }
      );

      if (error) {
        const response = (error as any).context;
        let serverMessage = '';

        if (response && typeof response.json === 'function') {
          try {
            const details = await response.json();
            serverMessage = details?.error || '';
          } catch {}
        }

        throw new Error(serverMessage || localize("AI önerileri alınamadı.", "Could not get recommendations."));
      }

      if (
        !data ||
        typeof data.introduction !== 'string' ||
        !Array.isArray(data.products)
      ) {
        throw new Error(localize("Beklenmeyen bir AI yanıtı alındı.", "The AI returned an unexpected response."));
      }

      if (data.unavailable) {
        setMessage(data.introduction);
        return;
      }
      setAdvice(data as Advice);
      const question = reply ? resultQuestion + '\n' + reply : concern.trim();
      setResultQuestion(question);
      try {
        const rows = await AsyncStorage.getItem(historyKey);
        const previous = rows ? JSON.parse(rows) : [];
        await AsyncStorage.setItem(historyKey, JSON.stringify([
          { id: Date.now(), question, category, budget, advice: data }, ...previous,
        ].slice(0, 30)));
      } catch {
        setMessage(localize("Yanıt hazır. Öneri geçmişine kaydedilemedi.", "Your reply is ready but could not be saved to recommendation history."));
      }
      setFollowUp('');
    } catch (error) {
      setMessage(
        localize("Yazdıkların duruyor. Öneri almak için biraz sonra tekrar deneyebilirsin.", "Your details are still here. You can try requesting recommendations again in a moment.")
      );
    } finally {
      setLoading(false);
    }
  };

  const saveProduct = async (product: Product, index: number) => {
    const key = String(index);
    if (saving !== null || saved.includes(key)) return;

    setSaving(key);
    setMessage('');

    try {
      const { error } = await supabase.from('beauty_collection').insert({
        user_id: userId,
        category,
        product_name: product.name,
        brand: product.brand,
        status: 'considering',
        source: 'ai',
        notes: product.reason,
      });

      if (error) throw error;

      setSaved((previous) => [...previous, key]);
      setMessage(localize("✓ Ürün Bakım Koleksiyonum bölümüne kaydedildi.", "✓ Product saved to My Product Collection."));
    } catch {
      setMessage(localize("Ürün kaydedilemedi. Tekrar deneyebilirsin.", "Could not save the product. Try again."));
    } finally {
      setSaving(null);
    }
  };

  const saveToRoutine=async(product:Product,index:number,chosen:RoutinePeriod|'Her İkisi')=>{
    if(saving!==null)return;
    const periods:RoutinePeriod[]=chosen==='Her İkisi'?['Sabah','Akşam']:[chosen];
    const missing=periods.filter(p=>!routineSaved.includes(index+':'+p));
    if(!missing.length){setRoutinePicker(null);return;}
    setSaving(String(index));setMessage('');
    const created:string[]=[];
    try{
      for(const period of missing){
        const result=await addRoutineItem(userId,{title:(product.brand?product.brand+' — ':'')+product.name,
          period,category,source:'ai-suggestion',note:product.caution});
        created.push(result.id);
      }
      setRoutineSaved(old=>[...old,...missing.map(p=>index+':'+p)]);
      setRoutinePicker(null);setMessage(localize("✓ Ürün seçtiğin rutinine eklendi.", "✓ Product added to your selected routine."));
    }catch{
      for(const id of created)await removeRoutineItem(userId,id).catch(()=>{});
      setMessage(localize("Rutine eklenemedi. Tekrar deneyebilirsin.", "Could not add it to your routine. Try again."));
    }finally{setSaving(null);}
  };

  const needs = category==='skin'?
    ['Nemlendirme','Sivilce & Komedon','Güneş Koruması','Hassasiyet','Cilt Bariyeri','Leke Görünümü']:
    category==='hair'?['Nemlendirme','Saç Derisi','Yıpranma','Bukle Belirginliği','Hacim','Isı Koruması']:
    ['Günlük Makyaj','Ten Ürünleri','Dudak','Göz Makyajı','Kalıcılık','Doğal Görünüm'];
  return <><ScrollView style={{backgroundColor:'#FFFFFF'}} contentContainerStyle={v.content} keyboardShouldPersistTaps="handled">
    <Text style={v.title}>{localize("Güzellik Danışmanı", "Beauty Advisor")}</Text>
    <Text style={v.subtitle}>{localize("Cilt, saç ve makyaj ihtiyaçların için sana özel öneriler.", "Personalized recommendations for skin, hair and makeup.")}</Text>
    <TouchableOpacity disabled={loading || saving !== null} onPress={() => void openHistory()} style={{paddingVertical:12}}>
      <Text style={v.link}>{localize("Öneri Geçmişi ›", "Recommendation History ›")}</Text>
    </TouchableOpacity>
    {historyOpen && <View>
      <TouchableOpacity onPress={() => setHistoryOpen(false)}><Text style={v.link}>{localize("Geçmişi Kapat", "Close History")}</Text></TouchableOpacity>
      {history.length === 0 && <Text style={v.smallCaption}>{localize("Henüz kayıtlı önerin yok.", "No saved recommendations yet.")}</Text>}
      {history.map(entry => <TouchableOpacity key={entry.id} style={{paddingVertical:12}} onPress={() => {
        setCategory(entry.category); setBudget(entry.budget); setConcern(localizeLabel(entry.question.split('\n')[0]));
        setResultQuestion(entry.question.split("\n").map(line => localizeLabel(line)).join("\n")); setAdvice(entry.advice); setSaved([]); setRoutineSaved([]);
        setFollowUp(''); setMessage(''); setExpandedRecommendation(null); setHistoryOpen(false);
      }}><Text style={v.link} numberOfLines={2}>{entry.question.split("\n").map(line => localizeLabel(line)).join("\n")}</Text></TouchableOpacity>)}
    </View>}
    <View style={v.categoryGrid}>
      {([['skin','bottle','Cilt Bakımı'],['hair','comb','Saç Bakımı'],['makeup','lipstick','Makyaj']] as const).map(([key,icon,label])=>
      <TouchableOpacity key={key} style={[v.categoryTile,category===key&&v.categoryTileActive]} onPress={()=>{setCategory(key);setConcern('');setAdvice(null);setFollowUp('');}} accessibilityRole="tab" accessibilityState={{selected:category===key}}>
       <PrizmaLineIcon name={icon} size={29}/><Text style={[v.categoryLabel,category===key&&v.categoryLabelActive]}>{localizeLabel(label)}</Text>
      </TouchableOpacity>)}
    </View>
    <View style={v.profileCard}>
      <PrizmaLineIcon name="profile" size={27}/>
      <View style={{flex:1}}><Text style={v.profileTitle}>{localize("Güzellik Profilin", "Your Beauty Profile")}</Text><Text style={v.profileDescription}>{localize("İhtiyaçlarına göre rehberli öneriler keşfet.", "Explore recommendations tailored to your needs.")}</Text></View>
    </View>
    {!advice&&<>
      <Text style={v.sectionTitle}>{localize("Bugün neye ihtiyacın var?", "What do you need today?")}</Text>
      <Text style={v.smallCaption}>{localize("Bir konu seç veya kendi ihtiyacını anlat.", "Choose a topic or describe what you need.")}</Text>
      <View style={v.needWrap}>{needs.map(need=><TouchableOpacity key={need} style={[v.needChip,concern===localizeLabel(need)&&v.needChipSelected]} onPress={()=>setConcern(localizeLabel(need))}>
        <Text style={[v.needText,concern===localizeLabel(need)&&v.needTextSelected]}>{localizeLabel(need)}</Text>
      </TouchableOpacity>)}</View>
      <Text style={v.sectionTitle}>{localize("Bütçe Tercihin", "Your Budget")}</Text>
      <View style={v.needWrap}>{(['Tümü','500 TL altı','500–1000 TL','1000 TL üzeri'] as const).map(value=><TouchableOpacity key={value} onPress={()=>setBudget(value)} style={[v.needChip,budget===value&&v.needChipSelected]}><Text style={[v.needText,budget===value&&v.needTextSelected]}>{budgetLabel(value)}</Text></TouchableOpacity>)}</View>
      <TextInput value={concern} onChangeText={setConcern} multiline maxLength={300} style={v.input} placeholder={localize("İhtiyacını biraz daha anlatabilirsin...", "Tell us a little more about what you need...")} placeholderTextColor="#8B858E"/>
      <TouchableOpacity onPress={()=>{void analyze();}} disabled={loading||!concern.trim()} style={v.primary}>{loading?<ActivityIndicator color="#69318A"/>:<Text style={v.primaryText}>{localize("Önerilerimi Gör  →", "See My Recommendations →")}</Text>}</TouchableOpacity>
    </>}
    {!!message&&<Text style={v.feedback}>{message}</Text>}
    {advice&&<View>
      <View style={v.resultHeading}><Text style={v.sectionTitle}>{localize("Bugün Sana Önerilerim", "Today’s Recommendations")}</Text><TouchableOpacity onPress={()=>{setAdvice(null);setFollowUp('');}}><Text style={v.link}>{localize("Yeni Arama ›", "New Search ›")}</Text></TouchableOpacity></View>
      <View style={v.userBubble}><Text style={v.userBubbleText}>{resultQuestion}</Text></View>
      <View style={v.adviceBubble}><Text style={v.link}>PRİZMA</Text><Text style={v.smallCaption}>{advice.introduction}</Text></View>
      {advice.products.length === 0 && <>
        <TextInput style={v.input} value={followUp} onChangeText={setFollowUp} multiline maxLength={300}
          placeholder={localize("Yanıtını yaz…", "Write your reply…")} accessibilityLabel={localize("Danışmanın sorusuna yanıt", "Reply to your advisor")} />
        <TouchableOpacity style={[v.primary, { opacity: loading || !followUp.trim() ? 0.5 : 1 }]}
          disabled={loading || !followUp.trim()} onPress={() => void analyze(followUp.trim())}>
          {loading ? <ActivityIndicator color="#69318A"/> : <Text style={v.primaryText}>{localize("Yanıtı Gönder", "Send Reply")}</Text>}
        </TouchableOpacity>
      </>}
      {advice.products.map((p,i)=><View key={p.name+i} style={v.productCard}>
        <RecommendationLink name={p.name} brand={p.brand}/>
          <View style={{flex:2}}><Text style={v.productBrand}>{p.brand}</Text><Text style={v.productName}>{p.name}</Text><Text style={v.productReason} numberOfLines={3}>{p.reason}</Text></View>
        <View style={v.productActions}>
          <TouchableOpacity style={v.outline} disabled={saving!==null||saved.includes(String(i))} onPress={()=>{void saveProduct(p,i);}}><Text style={v.outlineText}>{saved.includes(String(i))?localize("✓ Koleksiyonda", "✓ In Collection"):localize("Koleksiyona Ekle", "Add to Collection")}</Text></TouchableOpacity>
          <TouchableOpacity style={v.fill} disabled={saving!==null} onPress={()=>setRoutinePicker(i)}><Text style={v.fillText}>{localize("Rutine Ekle", "Add to Routine")}</Text></TouchableOpacity>
        </View>

        <TouchableOpacity onPress={()=>setExpandedRecommendation(expandedRecommendation===i?null:i)} style={v.accordion}><Text style={v.accordionText}>{localize("Neden önerildi?", "Why was this recommended?")} {expandedRecommendation===i?'⌃':'⌄'}</Text></TouchableOpacity>
        {expandedRecommendation===i&&<View style={v.expanded}><Text style={v.productReason}>{p.reason}</Text><Text style={v.caution}>{localize("Dikkat", "Caution")}: {p.caution}</Text></View>}
      </View>)}
      <Text style={v.disclaimer}>{localize("ⓘ AI hata yapabilir. Ürün içeriklerini, kullanım talimatlarını ve kişisel uyumluluğunu kontrol et.", "ⓘ AI can make mistakes. Check ingredients, directions, and whether the product is suitable for you.")}</Text>
    </View>}
  </ScrollView>
  <Modal visible={routinePicker!==null} transparent animationType="slide" onRequestClose={()=>setRoutinePicker(null)}><View style={v.sheetOverlay}><View style={v.sheet}>
  <Text style={v.sheetTitle}>{localize("Hangi rutinine ekleyelim?", "Which routine should this go in?")}</Text>
  <Text style={v.smallCaption}>{localize("Ürünün kullanım talimatlarını kontrol et.", "Check the product directions.")}</Text>
  {(['Sabah','Akşam','Her İkisi'] as const).map(period=><TouchableOpacity key={period} style={v.sheetOption} disabled={saving!==null} onPress={()=>{const index=routinePicker;if(index!==null&&advice?.products[index])void saveToRoutine(advice.products[index],index,period);}}><Text style={v.sheetOptionLabel}>{localizeLabel(period)}</Text><Text style={v.sheetOptionArrow}>›</Text></TouchableOpacity>)}
  <TouchableOpacity style={v.sheetCancel} onPress={()=>setRoutinePicker(null)}><Text style={v.sheetCancelText}>{localize("Vazgeç", "Cancel")}</Text></TouchableOpacity>
  </View></View></Modal></>;
}

const styles = StyleSheet.create({
  categoryRow: {
    flexDirection: 'row', gap: 8, marginBottom: 22,
  },
  categoryButton: {
    flex: 1, paddingVertical: 13, borderRadius: 12,
    backgroundColor: '#FFFFFF', alignItems: 'center',
  },
  categorySelected: {
    backgroundColor: '#805C9F',
  },
  categoryText: {
    color: '#6F6479', fontWeight: '700', fontSize: 14,
  },
  categoryTextSelected: {
    color: '#FFFFFF',
  },
  container: { flex: 1 },
  content: { padding: 20, paddingBottom: 45 },
  eyebrow: {
    fontSize: 11, letterSpacing: 2,
    color: '#805C9F', fontWeight: '700', marginBottom: 9,
  },
  title: {
    fontSize: 26, fontWeight: '800',
    color: '#352943', marginBottom: 12,
  },
  description: {
    fontSize: 14, lineHeight: 22,
    color: '#6F6479', marginBottom: 18,
  },
  label: {
    fontSize: 14, fontWeight: '700',
    color: '#352943', marginBottom: 9,
  },
  input: {
    minHeight: 105, borderWidth: 1,
    borderColor: '#D8D6DC', borderRadius: 16,
    padding: 14, textAlignVertical: 'top',
    color: '#352943', fontSize: 14,
    backgroundColor: '#FFFFFF', marginBottom: 14,
  },
  button: {
    backgroundColor: '#805C9F',
    borderRadius: 15, padding: 16, alignItems: 'center',
  },
  disabled: { opacity: 0.6 },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  message: {
    color: '#73549A', fontSize: 13,
    lineHeight: 20, marginTop: 14,
  },
  results: { marginTop: 26 },
  sectionTitle: {
    fontSize: 20, fontWeight: '800',
    color: '#352943', marginBottom: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18, padding: 18,
    marginBottom: 14, borderWidth: 1,
    borderColor: '#F3EAF8',
  },
  brand: {
    fontSize: 12, color: '#805C9F',
    fontWeight: '700', marginBottom: 5,
  },
  productName: {
    fontSize: 18, fontWeight: '800',
    color: '#352943', marginBottom: 14,
  },
  cardLabel: {
    fontSize: 13, fontWeight: '700',
    color: '#493957', marginBottom: 5,
  },
  cardText: {
    fontSize: 13, lineHeight: 20,
    color: '#6F6479', marginBottom: 13,
  },
  saveButton: {
    backgroundColor: '#805C9F',
    borderRadius: 12, padding: 13,
    alignItems: 'center', marginTop: 4,
  },
  savedButton: { backgroundColor: '#9A8BA9' },
  saveButtonText: {
    color: '#FFFFFF', fontSize: 13, fontWeight: '700',
  },
  periodRow: { flexDirection: 'row', gap: 7, marginTop: 11, marginBottom: 8 },
  periodChip: { borderRadius: 100, backgroundColor: '#F0E6F6', paddingVertical: 7, paddingHorizontal: 15 },
  periodChipSelected: { backgroundColor: '#79559A' },
  periodText: { color: '#5F4C6F', fontWeight: '700', fontSize: 12 },
  periodTextSelected: { color: '#FFFFFF' },
  routineButton: { borderWidth: 1, borderColor: '#AF8AC6', borderRadius: 12, padding: 12, alignItems: 'center' },
  routineButtonText: { color: '#785397', fontSize: 13, fontWeight: '800' },
  disclaimer: {
    fontSize: 12, lineHeight: 19,
    color: '#82778C', marginTop: 12,
  },
});

const v=StyleSheet.create({
 userBubble:{alignSelf:'flex-end',maxWidth:'88%',backgroundColor:'#69318A',borderRadius:16,padding:13,marginVertical:10},
 userBubbleText:{color:'#FFFFFF',fontSize:14},
 adviceBubble:{alignSelf:'flex-start',backgroundColor:'#F5EFF9',borderRadius:16,padding:13,marginBottom:12},
 compactProductImage:{height:115,width:120,alignItems:'center',justifyContent:'center'},licensedImage:{width:112,height:92},photoCredit:{fontSize:8,color:'#6E6872',textAlign:'center',marginTop:3},
 sheetOverlay:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(36,33,36,.35)'},sheet:{backgroundColor:'#FFFFFF',borderTopLeftRadius:22,borderTopRightRadius:22,padding:20,paddingBottom:32},sheetTitle:{fontSize:18,fontWeight:'700',color:'#242124',marginBottom:9},sheetOption:{minHeight:50,borderWidth:1,borderColor:'#D8D6DC',borderRadius:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:15,marginTop:9},sheetOptionLabel:{fontSize:14,color:'#69318A',fontWeight:'700'},sheetOptionArrow:{fontSize:23,color:'#69318A'},sheetCancel:{minHeight:48,alignItems:'center',justifyContent:'center'},sheetCancelText:{fontSize:13,color:'#6E6872'},

 content:{paddingHorizontal:15,paddingBottom:45,backgroundColor:'#FFFFFF'},
 title:{fontSize:23,fontWeight:'800',color:'#242124',textAlign:'center',marginTop:11},
 subtitle:{textAlign:'center',fontSize:13,color:'#6E6872',lineHeight:20,marginTop:8,marginBottom:18},
 categoryGrid:{flexDirection:'row',gap:9},
 categoryTile:{flex:1,borderWidth:1,borderColor:'#D8D6DC',borderRadius:16,minHeight:105,justifyContent:'center',alignItems:'center',gap:8,backgroundColor:'#FFFFFF'},
 categoryTileActive:{borderColor:'#69318A'},
 categoryLabel:{fontSize:12,color:'#242124'},categoryLabelActive:{fontWeight:'700',color:'#69318A'},
 profileCard:{borderWidth:1,borderColor:'#D8D6DC',borderRadius:16,padding:14,flexDirection:'row',alignItems:'center',gap:11,marginTop:16,minHeight:87},
 profileTitle:{color:'#242124',fontWeight:'700',fontSize:15},profileDescription:{fontSize:12,color:'#6E6872',marginTop:6},
 sectionTitle:{fontSize:17,fontWeight:'700',color:'#242124',marginTop:20,marginBottom:9},smallCaption:{fontSize:12,color:'#6E6872',marginBottom:10,lineHeight:18},
 needWrap:{flexDirection:'row',flexWrap:'wrap',gap:7,marginBottom:14},needChip:{borderRadius:19,borderWidth:1,borderColor:'#D8D6DC',paddingHorizontal:13,minHeight:40,justifyContent:'center'},needChipSelected:{backgroundColor:'#69318A',borderColor:'#69318A'},
 needText:{fontSize:12,color:'#69318A'},needTextSelected:{fontWeight:'700',color:'#FFFFFF'},input:{borderWidth:1,borderColor:'#D8D6DC',borderRadius:14,padding:12,minHeight:68,marginTop:6,fontSize:13,color:'#242124'},
 primary:{minHeight:52,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#69318A',borderRadius:15,alignItems:'center',justifyContent:'center',marginTop:15},primaryText:{fontSize:14,color:'#69318A',fontWeight:'700'},feedback:{fontSize:12,color:'#69318A',marginTop:10},
 resultHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},link:{color:'#69318A',fontSize:12,fontWeight:'700'},
 productCard:{borderWidth:1,borderColor:'#D8D6DC',borderRadius:16,padding:12,marginTop:12},
 productLine:{flexDirection:'row',alignItems:'center',gap:12},productBrand:{fontSize:12,color:'#6E6872'},productName:{fontSize:15,color:'#242124',fontWeight:'700',marginTop:4},productReason:{fontSize:12,color:'#6E6872',lineHeight:18,marginTop:6},
 productActions:{flexDirection:'row',gap:8,marginTop:13},outline:{flex:1,minHeight:44,borderWidth:1,borderColor:'#69318A',borderRadius:12,alignItems:'center',justifyContent:'center'},outlineText:{color:'#69318A',fontWeight:'700',fontSize:12},
 fill:{flex:1,minHeight:44,backgroundColor:'#69318A',borderRadius:12,alignItems:'center',justifyContent:'center'},fillText:{color:'#FFFFFF',fontSize:12,fontWeight:'700'},
 periodRow:{flexDirection:'row',gap:8,marginTop:8},periodButton:{borderWidth:1,borderColor:'#D8D6DC',minHeight:37,borderRadius:11,paddingHorizontal:15,justifyContent:'center'},periodButtonSelected:{borderColor:'#69318A'},periodText:{fontSize:11,color:'#69318A'},
 accordion:{marginTop:12,minHeight:45,borderWidth:1,borderColor:'#D8D6DC',borderRadius:11,justifyContent:'center',paddingHorizontal:11},accordionText:{color:'#242124',fontWeight:'700',fontSize:12},expanded:{padding:12},caution:{fontSize:11,color:'#6E6872',marginTop:8},
 disclaimer:{fontSize:11,color:'#6E6872',lineHeight:17,marginTop:16}
});
