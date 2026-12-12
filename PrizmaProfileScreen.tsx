import { localize, localizeLabel, setLanguage, useLanguage } from './language';
import PrizmaLineIcon from './PrizmaLineIcon';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import { PRIZMA as P } from './prizmaTheme';

export const launchPageKey = (userId: string) => 'prizma:' + userId + ':launch-page';

type ViewName = 'account' | 'main' | 'signature' | 'privacy' | 'notifications' | 'settings' | 'premium' | 'learned';
type Props = {
  userId: string;
  email: string;
  onEdit: () => void;
  onLogout: () => void;
  onDeleteAccount: () => void;
  onOpenChat: () => void;
  editing: boolean;
};

const readable = (value: unknown):string => {
 if(Array.isArray(value))return value.map(readable).filter(x=>x!==localizeLabel('Henüz belirtilmedi')).join(' · ')||localizeLabel('Henüz belirtilmedi');
 if(typeof value!=='string')return localizeLabel('Henüz belirtilmedi');
 const trimmed=value.trim();if(!trimmed)return localizeLabel('Henüz belirtilmedi');
 if(trimmed.startsWith('[')){try{const parsed=JSON.parse(trimmed);if(Array.isArray(parsed))return parsed.map(readable).join(' · ');}catch{}}
 return trimmed.replace(/["\[\]]/g,'').replace(/\s*,\s*/g,' · ').split(' · ').map(label => localizeLabel(label)).join(' · ');
};
const sections = [
  { key: 'style', icon: '♧', title: 'Stilim' },
  { key: 'colors', icon: '◐', title: 'Renk Paletim' },
  { key: 'skin_type', icon: '◯', title: 'Cilt Profilim' },
  { key: 'hair_type', icon: '〰', title: 'Saç Profilim' },
] as const;

export default function PrizmaProfileScreen({ userId, email, onEdit, onLogout, onDeleteAccount, onOpenChat, editing }: Props) {
  const language = useLanguage();
  const [page, setPage] = useState<ViewName>('main');
  const [signatureTab, setSignatureTab] = useState<'Genel Bakış' | 'Stil' | 'Güzellik' | 'AI Tercihlerim'>('Genel Bakış');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [launchPage, setLaunchPage] = useState<'Ana Sayfa' | 'Gardırop'>('Ana Sayfa');
  const [settingsFeedback, setSettingsFeedback] = useState('');
  const [savingLaunchPage, setSavingLaunchPage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [learnPreferences, setLearnPreferences] = useState(false);
  const [useChats, setUseChats] = useState(false);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [privacyFeedback, setPrivacyFeedback] = useState('');
  const [learnedRows, setLearnedRows] = useState<{id:string;sentiment:'liked'|'disliked';item_ids:string[]}[]>([]);
  const [learnedLoading, setLearnedLoading] = useState(false);
  const loadLearned=async()=>{
    setLearnedLoading(true);
    const {data,error}=await supabase.from('outfit_feedback').select('id,sentiment,item_ids')
      .eq('user_id',userId).order('created_at',{ascending:false}).limit(100);
    if(error)setPrivacyFeedback('Öğrenilen tercihler yüklenemedi.');
    else setLearnedRows((data||[]) as {id:string;sentiment:'liked'|'disliked';item_ids:string[]}[]);
    setLearnedLoading(false);
  };
  const deleteLearned=async(id:string)=>{
    setLearnedLoading(true);
    const {error}=await supabase.from('outfit_feedback').delete().eq('user_id',userId).eq('id',id);
    if(error)setPrivacyFeedback('Tercih silinemedi.');
    else setLearnedRows(old=>old.filter(x=>x.id!==id));
    setLearnedLoading(false);
  };
  useEffect(() => {
    let mounted = true;
    supabase.from('prizma_ai_preferences').select('learn_preferences,use_chats_for_personalization')
      .eq('user_id',userId).maybeSingle().then(({data,error})=>{
        if(!mounted)return;
        if(error){setPrivacyFeedback('İzin ayarları yüklenemedi.');return;}
        setLearnPreferences(data?.learn_preferences===true);
        setUseChats(data?.use_chats_for_personalization===true);
      });
    return ()=>{mounted=false;};
  },[userId]);
  const savePrivacy = async (name:'learn_preferences'|'use_chats_for_personalization', enabled:boolean) => {
    if(savingPrivacy)return;
    setSavingPrivacy(true);setPrivacyFeedback('');
    const {error}=await supabase.from('prizma_ai_preferences').upsert({
      user_id:userId,
      learn_preferences:name==='learn_preferences'?enabled:learnPreferences,
      use_chats_for_personalization:name==='use_chats_for_personalization'?enabled:useChats,
      updated_at:new Date().toISOString(),
    },{onConflict:'user_id'});
    if(error)setPrivacyFeedback('İzin kaydedilemedi: '+error.message);
    else {
      setLearnPreferences(name==='learn_preferences'?enabled:learnPreferences);
      setUseChats(name==='use_chats_for_personalization'?enabled:useChats);
      setPrivacyFeedback('Tercihin kaydedildi.');
    }
    setSavingPrivacy(false);
  };
  const resetPreferences = async () => {
    if(savingPrivacy)return;
    setSavingPrivacy(true);
    const {error}=await supabase.from('prizma_ai_preferences').delete().eq('user_id',userId);
    if(error)setPrivacyFeedback('İzinler sıfırlanamadı.');
    else {setLearnPreferences(false);setUseChats(false);setPrivacyFeedback('AI öğrenme izinlerin sıfırlandı. Sohbet arşivin bu işlemle silinmez.');}
    setSavingPrivacy(false);
  };
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await supabase.from('user_profiles').select('answers').eq('user_id', userId).maybeSingle();
      const profile = data?.answers;
      if (profile && typeof profile === 'object' && !Array.isArray(profile)) {
        setAnswers(profile as Record<string, string>);
      }
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { void reload(); }, [reload, editing]);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(launchPageKey(userId)).then(value => {
      if (active) setLaunchPage(value === 'Gardırop' ? "Gardırop" : 'Ana Sayfa');
    }).catch(() => {
      if (active) setSettingsFeedback('Açılış tercihi yüklenemedi.');
    });
    return () => { active = false; };
  }, [userId]);

  async function saveLaunchPage(value: typeof launchPage) {
    if (savingLaunchPage || value === launchPage) return;
    setSavingLaunchPage(true);
    setSettingsFeedback('');
    try {
      await AsyncStorage.setItem(launchPageKey(userId), value);
      setLaunchPage(value);
    } catch {
      setSettingsFeedback('Açılış tercihi kaydedilemedi.');
    } finally {
      setSavingLaunchPage(false);
    }
  }

  async function openSystemPage(action: () => Promise<unknown>) {
    setSettingsFeedback('');
    try {
      await action();
    } catch {
      setSettingsFeedback('Bu ekran açılamadı. Cihazının ayarlarından tekrar dene.');
    }
  }

  const row = (title: string, detail: string, action: () => void, icon = '›') => (
    <TouchableOpacity key={title} style={s.menuRow} onPress={action} accessibilityRole="button">
      <View style={s.menuCopy}>
        <Text style={s.rowTitle}>{title}</Text>
        <Text style={s.rowDetail}>{detail}</Text>
      </View>
      <Text style={s.chevron}>{icon}</Text>
    </TouchableOpacity>
  );

  if (page === 'signature') {
    return (
      <View style={s.page}>
        <TouchableOpacity accessibilityRole="button" onPress={() => setPage('main')} style={s.back}><Text style={s.backText}>{localize("‹ Profil", "‹ Profile")}</Text></TouchableOpacity>
        <Text style={s.heading}>{localize("PRİZMA İmzam", "My PRİZMA Signature")}</Text>
        <Text style={s.subtitle}>{localize("Sana özel stil ve güzellik kimliğin.", "Your personal style and beauty profile.")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.signatureTabs}>
          {(['Genel Bakış', 'Stil', 'Güzellik', 'AI Tercihlerim'] as const).map(tab => (
            <TouchableOpacity
              key={tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: signatureTab === tab }}
              onPress={() => setSignatureTab(tab)}
              style={[s.signatureTab, signatureTab === tab && s.signatureTabActive]}
            ><Text style={[s.signatureTabLabel, signatureTab === tab && s.signatureTabLabelActive]}>{localizeLabel(tab)}</Text></TouchableOpacity>
          ))}
        </ScrollView>
        {signatureTab === 'Genel Bakış' && (<>
          <View style={s.signatureV2}><View style={s.signatureLogo}><PrizmaLineIcon name="palette" size={39}/></View>
            <View style={{flex:1}}><Text style={s.signatureHeading}>{localize("PRİZMA İmzam", "My PRİZMA Signature")}</Text><Text style={s.paragraph}>{localize("Stil, güzellik ve tercihlerinle sana özel profilin.", "Your profile brings together your style and beauty preferences.")}</Text></View>
          </View>
          <View style={s.signatureSectionHeading}><Text style={s.sectionTitle}>{localize("Profil Özeti", "Profile Summary")}</Text><TouchableOpacity onPress={onEdit}><Text style={s.signatureEdit}>{localize("Düzenle  ✎", "Edit ✎")}</Text></TouchableOpacity></View>
          <View style={s.signatureGrid}>
            <View style={s.signatureGridCard}><PrizmaLineIcon name="hanger" size={28}/><View style={{flex:1}}><Text style={s.gridTitle}>{localize("Stil", "Style")}</Text><Text style={s.gridValue} numberOfLines={2}>{readable(answers.style)}</Text><View style={s.swatchRow}><View style={[s.swatch,{backgroundColor:'#6B344D'}]}/><View style={[s.swatch,{backgroundColor:'#AE8494'}]}/><View style={[s.swatch,{backgroundColor:'#CFAB9B'}]}/></View></View></View>
            <View style={s.signatureGridCard}><PrizmaLineIcon name="palette" size={28}/><View style={{flex:1}}><Text style={s.gridTitle}>{localize("Renk Paletim", "My Color Palette")}</Text><Text style={s.gridValue} numberOfLines={2}>{readable(answers.colors)}</Text><View style={s.swatchRow}>{['#4B304D','#956982','#D2AA94','#E6D5C7'].map(c=><View key={c} style={[s.swatch,{backgroundColor:c}]}/>)}</View></View></View>
            <View style={s.signatureGridCard}><PrizmaLineIcon name="profile" size={28}/><View style={{flex:1}}><Text style={s.gridTitle}>{localize("Cilt Profilim", "My Skin Profile")}</Text><Text style={s.gridValue} numberOfLines={2}>{readable(answers.skin_type)}</Text></View></View>
            <View style={s.signatureGridCard}><PrizmaLineIcon name="brush" size={28}/><View style={{flex:1}}><Text style={s.gridTitle}>{localize("Saç Profilim", "My Hair Profile")}</Text><Text style={s.gridValue} numberOfLines={2}>{readable(answers.hair_type)}</Text></View></View>
          </View>
          <TouchableOpacity style={s.signatureRow} onPress={()=>setSignatureTab('AI Tercihlerim')}>
            <Text style={s.signatureRowIcon}>◎</Text><View style={{flex:1}}><Text style={s.rowTitle}>{localize("PRİZMA AI Özeti", "PRİZMA AI Summary")}</Text><Text style={s.rowDetail}>{learnPreferences?localize("Onayladığın tercihlerin önerilerinde kullanılabilir.", "Approved preferences can be used for recommendations."):localize("Öğrenme izni kapalı. Verilerin kontrolü sende.", "Learning is off. You control your data.")}</Text></View><Text style={s.chevron}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.signatureRow} onPress={onEdit}>
            <Text style={s.signatureRowIcon}>◎</Text><View style={{flex:1}}><Text style={s.rowTitle}>{localize("Hedeflerim", "My Goals")}</Text><Text style={s.rowDetail}>{localize("Stilimi geliştirmek ve bakım tercihlerimi düzenlemek", "Develop my style and organize my care preferences")}</Text></View><Text style={s.chevron}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.signatureRow} onPress={()=>{setPage('learned');void loadLearned();}}>
            <Text style={s.signatureRowIcon}>▱</Text><View style={{flex:1}}><Text style={s.rowTitle}>{localize("Öğrenilen Tercihlerim", "My Learned Preferences")}</Text><Text style={s.rowDetail}>{localize("Beğendiğin stil, renk, ürün ve kombinleri yönet", "Manage your favorite styles, colors, products and outfits")}</Text></View><Text style={s.chevron}>›</Text>
          </TouchableOpacity>
        </>)}
        {signatureTab === 'Stil' && (<View style={s.styleDashboard}>
          <View style={s.styleHero}>
            <View style={s.styleHeroCopy}>
              <Text style={s.styleEyebrow}>{localize("PRİZMA / STİL KİMLİĞİM", "PRİZMA / MY STYLE IDENTITY")}</Text>
              <Text style={s.styleHeroTitle}>{localize("Benim Stil Dünyam", "My Style")}</Text>
              <Text style={s.styleHeroCaption}>{localize("Tarzını, renklerini ve kombin tercihlerini tek bir yerde keşfet.", "Explore your style, colors and outfit preferences in one place.")}</Text>
            </View>
            <View style={s.styleHeroGraphic}>
              <View style={[s.styleGraphicBand,{backgroundColor:'#D9C2D8',transform:[{rotate:'-18deg'}]}]}/>
              <View style={[s.styleGraphicBand,{backgroundColor:'#9A6FAB',transform:[{rotate:'16deg'}],left:19,top:7}]}/>
              <View style={s.styleGraphicCircle}><PrizmaLineIcon name="hanger" size={30}/></View>
            </View>
          </View>
          <View style={s.styleFeatureCard}>
            <View style={s.styleCardHead}><View style={s.styleIconBadge}><PrizmaLineIcon name="hanger" size={27}/></View>
              <View style={{flex:1}}><Text style={s.styleCardTitle}>{localize("Stil Kimliğim", "My Style Identity")}</Text><Text style={s.styleCardCaption}>{localize("Kendimi nasıl ifade ediyorum?", "How do I express myself?")}</Text></View>
              <TouchableOpacity onPress={onEdit}><Text style={s.styleEdit}>{localize("Düzenle ›", "Edit ›")}</Text></TouchableOpacity>
            </View>
            <Text style={s.styleValue}>{readable(answers.style)}</Text>
            <View style={s.styleDivider}/>
            <Text style={s.styleField}>{localize("Giyimde Önceliklerim", "My Clothing Priorities")}</Text>
            <Text style={s.styleDescription}>{readable(answers.clothing)}</Text>
          </View>
          <View style={s.stylePaletteCard}>
            <View style={s.styleCardHead}><View style={[s.styleIconBadge,{backgroundColor:'#F9F0F3'}]}><PrizmaLineIcon name="palette" size={27}/></View>
              <View style={{flex:1}}><Text style={s.styleCardTitle}>{localize("Renk Dünyam", "My Colors")}</Text><Text style={s.styleCardCaption}>{localize("Kişisel renk ve palet tercihlerim", "My color and palette preferences")}</Text></View>
              <TouchableOpacity onPress={onEdit}><Text style={s.styleEdit}>{localize("Düzenle ›", "Edit ›")}</Text></TouchableOpacity>
            </View>
            <Text style={s.styleValue}>{readable(answers.colors)}</Text>
            <View style={s.styleColorBars}>
              {(['#593C65','#8C6C8E','#C29CB0','#E8CED4','#F4E7DF'] as const).map((shade,i)=><View key={shade} style={[s.styleColorBar,{backgroundColor:shade,flex:i===0?1.3:1}]}/>)}
            </View>
            <Text style={s.stylePaletteNote}>{localize("Dekoratif renk örnekleri · Profilindeki renk tercihlerini temsil etmez.", "Decorative swatches · These do not represent your profile preferences.")}</Text>
          </View>
          <View style={s.styleLowerGrid}>
            <TouchableOpacity style={[s.styleMiniCard,{backgroundColor:'#F8F3FA'}]} onPress={onEdit}>
              <PrizmaLineIcon name="shirt" size={28}/>
              <Text style={s.styleMiniTitle}>{localize("Stil Tercihlerim", "My Style Preferences")}</Text>
              <Text style={s.styleMiniText} numberOfLines={3}>{readable(answers.style)}</Text>
              <Text style={s.styleMiniLink}>{localize("Profili Düzenle ›", "Edit Profile ›")}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.styleMiniCard,{backgroundColor:'#FBF5F5'}]} onPress={onEdit}>
              <PrizmaLineIcon name="layers" size={28}/>
              <Text style={s.styleMiniTitle}>{localize("Kombin Önceliğim", "My Outfit Priority")}</Text>
              <Text style={s.styleMiniText} numberOfLines={3}>{readable(answers.clothing)}</Text>
              <Text style={s.styleMiniLink}>{localize("Tercihleri Düzenle ›", "Edit Preferences ›")}</Text>
            </TouchableOpacity>
          </View>
          <Text style={s.styleFooter}>{localize("Stil panon yalnızca profilinde belirttiğin tercihlerle hazırlanır; eksik bilgiler tahmin edilmez.", "Your style board uses only the preferences you provided in your profile. Missing details are not inferred.")}</Text>
        </View>)}
        {signatureTab === 'Güzellik' && (<View style={s.beautyDashboard}>
          <View style={s.beautyIntro}><Text style={s.beautyIntroTitle}>{localize("Benim Güzellik Kimliğim", "My Beauty Identity")}</Text>
            <Text style={s.beautyIntroSub}>{localize("Cildin, saçın ve makyaj tercihlerin — hepsi bir arada.", "Your skin, hair and makeup preferences in one place.")}</Text>
            <View style={s.beautyHeaderDots}><View style={[s.beautyColor,{backgroundColor:'#69318A'}]}/><View style={[s.beautyColor,{backgroundColor:'#C697B7'}]}/><View style={[s.beautyColor,{backgroundColor:'#EBD5C3'}]}/></View>
          </View>
          <View style={s.beautyPanel}>
            <View style={s.beautyPanelHeader}><View style={[s.beautyIconWrap,{backgroundColor:'#F5EDF9'}]}><PrizmaLineIcon name="bottle" size={27}/></View>
              <View style={{flex:1}}><Text style={s.beautySectionName}>{localize("Cilt Profilim", "My Skin Profile")}</Text><Text style={s.beautySectionSub}>{localize("Cildimi tanıyorum", "I know my skin")}</Text></View>
              <TouchableOpacity onPress={onEdit}><Text style={s.beautyEdit}>{localize("Düzenle ›", "Edit ›")}</Text></TouchableOpacity>
            </View>
            <View style={s.beautyInfoGrid}>
              <View style={s.beautyInfoItem}><Text style={s.beautyField}>{localize("Cilt tipi", "Skin type")}</Text><Text style={s.beautyValue}>{readable(answers.skin_type)}</Text></View>
              <View style={s.beautyInfoItem}><Text style={s.beautyField}>{localize("Hassasiyet", "Sensitivity")}</Text><Text style={s.beautyValue}>{readable(answers.skin_sensitivity)}</Text></View>
              <View style={s.beautyInfoWide}><Text style={s.beautyField}>{localize("Cilt ihtiyaçları", "Skin concerns")}</Text><Text style={s.beautyValue}>{readable(answers.skin_concerns||answers.skin_goals)}</Text></View>
            </View>
          </View>
          <View style={s.beautyPanel}>
            <View style={s.beautyPanelHeader}><View style={[s.beautyIconWrap,{backgroundColor:'#F3EFFB'}]}><PrizmaLineIcon name="brush" size={27}/></View>
              <View style={{flex:1}}><Text style={s.beautySectionName}>{localize("Saç Profilim", "My Hair Profile")}</Text><Text style={s.beautySectionSub}>{localize("Saç yapım ve tercihlerim", "My hair type and preferences")}</Text></View>
              <TouchableOpacity onPress={onEdit}><Text style={s.beautyEdit}>{localize("Düzenle ›", "Edit ›")}</Text></TouchableOpacity>
            </View>
            <View style={s.beautyInfoGrid}>
              <View style={s.beautyInfoItem}><Text style={s.beautyField}>{localize("Saç tipi ve yapısı", "Hair type and texture")}</Text><Text style={s.beautyValue}>{readable(answers.hair_type)}</Text></View>
              <View style={s.beautyInfoItem}><Text style={s.beautyField}>{localize("Saç derisi", "Scalp")}</Text><Text style={s.beautyValue}>{readable(answers.scalp_type)}</Text></View>
              <View style={s.beautyInfoWide}><Text style={s.beautyField}>{localize("Saç durumu", "Hair condition")}</Text><Text style={s.beautyValue}>{readable(answers.hair_condition)}</Text></View>
            </View>
          </View>
          <View style={s.beautyPanel}>
            <View style={s.beautyPanelHeader}><View style={[s.beautyIconWrap,{backgroundColor:'#FCF0F5'}]}><PrizmaLineIcon name="lipstick" size={27}/></View>
              <View style={{flex:1}}><Text style={s.beautySectionName}>{localize("Makyaj Profilim", "My Makeup Profile")}</Text><Text style={s.beautySectionSub}>{localize("Kendi güzellik tercihlerim", "My beauty preferences")}</Text></View>
              <TouchableOpacity onPress={onEdit}><Text style={s.beautyEdit}>{localize("Düzenle ›", "Edit ›")}</Text></TouchableOpacity>
            </View>
            <View style={s.beautyInfoGrid}>
              <View style={s.beautyInfoItem}><Text style={s.beautyField}>{localize("Makyaj tercihleri", "Makeup preferences")}</Text><Text style={s.beautyValue}>{readable(answers.makeup||answers.makeup_style||answers.makeup_preferences)}</Text></View>
              <View style={s.beautyInfoItem}><Text style={s.beautyField}>{localize("Cilt alt tonu", "Skin undertone")}</Text><Text style={s.beautyValue}>{readable(answers.skin_undertone)}</Text></View>
              <View style={s.beautyInfoWide}><Text style={s.beautyField}>{localize("Sevdiğim renkler", "My favorite colors")}</Text><Text style={s.beautyValue}>{readable(answers.colors)}</Text></View>
            </View>
          </View>
          <Text style={s.beautyNote}>{localize("Bu alan yalnızca profilinde paylaştığın bilgilere dayanır. Belirtilmeyen özellikler tahmin edilmez.", "This section uses only the details you shared in your profile. Missing details are not inferred.")}</Text>
        </View>)}
        {signatureTab === 'AI Tercihlerim' && (
          <View style={s.infoBox}>
            <Text style={s.sectionTitle}>{localize("AI Öğrenme Tercihlerim", "AI Learning Preferences")}</Text>
            <Text style={s.paragraph}>{localize("Tercihlerimden öğrenme iznini yönetebilir ve kayıtlı beğenilerini silebilirsin. İzin varsayılan olarak kapalıdır.", "Manage permission to learn from your preferences and delete saved likes. Permission is off by default.")}</Text>
            <TouchableOpacity style={s.outlineButton} onPress={() => setPage('privacy')}><Text style={s.outlineText}>{localize("Gizlilik Ayarlarını Gör", "View Privacy Settings")}</Text></TouchableOpacity>
            <TouchableOpacity style={s.outlineButton} onPress={()=>{setPage('learned');void loadLearned();}}><Text style={s.outlineText}>{localize("Öğrenilen Tercihlerimi Yönet", "Manage My Learned Preferences")}</Text></TouchableOpacity>
          </View>
        )}
        <TouchableOpacity style={s.primaryButton} onPress={onEdit} disabled={editing}>
          <Text style={s.primaryText}>{editing ? localize("Açılıyor...", "Opening…") : localize("Tercihlerimi Düzenle", "Edit My Preferences")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (page === 'account' || page === 'notifications' || page === 'settings' || page === 'premium') {
    const headings = { account: localize("Hesap Bilgilerim", "Account Details"), notifications: localize("Bildirimler", "Notifications"), settings: localize("Uygulama Ayarları", "App Settings"), premium: localize("Premium Üyelik", "Premium Membership") };
    return (
      <View style={s.page}>
        <TouchableOpacity accessibilityRole="button" onPress={() => { setSettingsFeedback(''); setPage('main'); }} style={s.back}>
          <Text style={s.backText}>{localize("‹ Profil", "‹ Profile")}</Text>
        </TouchableOpacity>
        <Text style={s.heading}>{headings[page]}</Text>
        {page === 'account' && <>
          <View style={s.infoBox}>
            <Text style={s.sectionTitle}>{localize("E-posta", "Email")}</Text>
            <Text style={s.paragraph} selectable>{email}</Text>
          </View>
          {row(localize("Profil tercihlerini düzenle", "Edit profile preferences"), localize("Stil, renk, cilt ve saç bilgilerin", "Your style, color, skin and hair information"), onEdit)}
        </>}
        {page === 'notifications' && <>
          <Text style={s.paragraph}>{localize("Bildirim izinlerini ve cihaz tercihlerini sistem ayarlarından yönetebilirsin.", "Manage notification permissions and device preferences in your system settings.")}</Text>
          {row(localize("Bildirim ayarlarını aç", "Open Notification Settings"), localize("Cihaz ayarları", "Device settings"), () => void openSystemPage(() => Linking.openSettings()))}
        </>}
        {page === 'settings' && <>
          {row(localize('Dil', 'Language'), language === 'tr' ? 'Türkçe · English' : 'English · Türkçe', () => setLanguage(language === 'tr' ? 'en' : 'tr'))}
          <View style={s.infoBox}>
            <Text style={s.sectionTitle}>{localize("Açılış ekranı", "Start Screen")}</Text>
            <Text style={s.paragraph}>{localize("PRİZMA açıldığında ilk göreceğin ekranı seç.", "Choose which screen opens first in PRİZMA.")}</Text>
            <View style={s.signatureTabs}>
              {(['Ana Sayfa', 'Gardırop'] as const).map(value => (
                <TouchableOpacity key={value} accessibilityRole="radio" accessibilityState={{ checked: launchPage === value }}
                  disabled={savingLaunchPage} onPress={() => void saveLaunchPage(value)}
                  style={[s.signatureTab, launchPage === value && s.signatureTabActive]}>
                  <Text style={[s.signatureTabLabel, launchPage === value && s.signatureTabLabelActive]}>{localizeLabel(value)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          {Platform.OS === 'android' && row(localize("Erişilebilirlik", "Accessibility"), localize("Cihazın erişilebilirlik ayarları", "Device accessibility settings"), () => void openSystemPage(() => Linking.sendIntent('android.settings.ACCESSIBILITY_SETTINGS')))}
        </>}
        {page === 'premium' && <>
          <Text accessibilityRole="header" style={s.profileTileTitle}>{localize("Abonelik henüz aktif değil", "Subscriptions are not active yet")}</Text>
          <Text style={s.paragraph}>{localize("Premium için planlanan özellikler", "Planned Premium features")}</Text>
          <Text style={s.paragraph}>{localize("• Kendi fotoğrafında sanal kıyafet deneme", "• Virtual try-on with your own photo")}</Text>
          <Text style={s.paragraph}>{localize("• AI kombin önerileri ve stil sohbeti için ek kullanım hakkı", "• More AI outfit recommendations and style chat usage")}</Text>
          <Text style={s.paragraph}>{localize("• Kıyafet fotoğraflarında arka plan kaldırma için ek kullanım hakkı", "• More background removals for wardrobe photos")}</Text>
        </>}
        {!!settingsFeedback && <Text accessibilityRole="alert" style={s.feedback}>{settingsFeedback}</Text>}
      </View>
    );
  }

  if (page === 'learned') {
    return <View style={s.page}>
      <TouchableOpacity accessibilityRole="button" onPress={()=>setPage('signature')} style={s.back}><Text style={s.backText}>{localize("‹ PRİZMA İmzam", "‹ My PRİZMA Signature")}</Text></TouchableOpacity>
      <Text style={s.heading}>{localize("Öğrenilen Tercihlerim", "My Learned Preferences")}</Text>
      <Text style={s.subtitle}>{localize("Kombinlerine verdiğin beğeni ve beğenmeme işaretleri burada yönetilir. Öğrenme izni kapalıysa bu veriler yeni AI önerilerinde kullanılmaz.", "Manage your outfit likes and dislikes here. New AI recommendations do not use this data when learning is disabled.")}</Text>
      {learnedLoading&&<ActivityIndicator color={P.purple}/>}
      {!learnedLoading&&learnedRows.length===0&&<View style={s.infoBox}><Text style={s.paragraph}>{localize("Henüz kayıtlı kombin geri bildirimi yok.", "No outfit feedback yet.")}</Text></View>}
      {learnedRows.map(row=><View style={s.learnedRow} key={row.id}>
        <View style={{flex:1}}><Text style={s.permissionTitle}>{row.sentiment==='liked'?localize("Beğendiğim kombin", "Liked Outfit"):localize("Beğenmediğim kombin", "Disliked Outfit")}</Text>
          <Text style={s.paragraph}>{row.item_ids.length} {localize("kıyafet parçası", row.item_ids.length === 1 ? "garment" : "garments")}</Text></View>
        <TouchableOpacity onPress={()=>{void deleteLearned(row.id);}} disabled={learnedLoading} accessibilityRole="button"><Text style={s.deleteAction}>{localize("Kaldır", "Remove")}</Text></TouchableOpacity>
      </View>)}
      {!!privacyFeedback&&<Text style={s.feedback}>{privacyFeedback}</Text>}
      <TouchableOpacity style={s.outlineButton} onPress={()=>setPage('privacy')}><Text style={s.outlineText}>{localize("AI Öğrenme İzinlerine Git", "Go to AI Learning Permissions")}</Text></TouchableOpacity>
    </View>;
  }

  if (page === 'privacy') {
    return (
      <View style={s.page}>
        <TouchableOpacity accessibilityRole="button" onPress={() => setPage('main')} style={s.back}><Text style={s.backText}>{localize("‹ Profil", "‹ Profile")}</Text></TouchableOpacity>
        <Text style={s.heading}>{localize("Gizlilik ve Veri Yönetimi", "Privacy and Data")}</Text>
        <Text style={s.subtitle}>{localize("Verilerinin nasıl kullanıldığını şeffaf biçimde gör.", "See how your data is used.")}</Text>
        <View style={s.infoBox}>
          <Text style={s.sectionTitle}>{localize("AI Öğrenme İzinleri", "AI Learning Permissions")}</Text>
          <Text style={s.paragraph}>{localize("İki izin de varsayılan olarak kapalıdır. Sohbetlerin mevcut konuşmanın yanıtlanması için işlenmesi, sohbet geçmişinden kalıcı kişiselleştirme yapılmasından ayrıdır.", "Both permissions are off by default. Using your chat to answer the current conversation is separate from using chat history for lasting personalization.")}</Text>
          {([
            { key:'learn_preferences' as const, title:localize("Tercihlerimden Öğren", "Learn from My Preferences"), detail:'Beğenilerini gelecekteki önerilerde kullanma izni.', checked:learnPreferences },
            { key:'use_chats_for_personalization' as const, title:localize("Sohbetlerimi Kişiselleştirmede Kullan", "Use My Chats for Personalization"), detail:'Geçmiş sohbetlerden yeni kişisel öneriler oluşturma izni.', checked:useChats },
          ]).map(item=>(
            <TouchableOpacity key={item.key} style={s.permissionRow} accessibilityRole="switch" accessibilityState={{checked:item.checked,disabled:savingPrivacy}}
              onPress={()=>{void savePrivacy(item.key,!item.checked);}} disabled={savingPrivacy}>
              <View style={{flex:1}}><Text style={s.permissionTitle}>{item.title}</Text><Text style={s.paragraph}>{item.detail}</Text></View>
              <View style={[s.switchTrack,item.checked&&s.switchActive]}><View style={[s.switchKnob,item.checked&&s.switchKnobActive]}/></View>
            </TouchableOpacity>
          ))}
          {!!privacyFeedback&&<Text style={s.feedback} accessibilityRole="alert">{privacyFeedback}</Text>}
          <TouchableOpacity style={s.outlineButton} onPress={()=>{setPage('learned');void loadLearned();}}><Text style={s.outlineText}>{localize("Öğrenilen Tercihleri Yönet", "Manage Learned Preferences")}</Text></TouchableOpacity>
          <TouchableOpacity style={s.outlineButton} disabled={savingPrivacy} onPress={()=>{void resetPreferences();}}>
            <Text style={s.outlineText}>{localize("Öğrenme İzinlerimi Sıfırla", "Reset My Learning Permissions")}</Text>
          </TouchableOpacity>
          <Text style={[s.paragraph,{marginTop:9}]}>{localize("Kombin önerileri yalnızca izin verdiğinde kombin geri bildirimlerini kullanır. Geçmiş sohbetlerden kalıcı kişiselleştirme bu sürümde etkin değildir.", "Outfit recommendations use your outfit feedback only with your permission. This version does not use past chats for lasting personalization.")}</Text>
        </View>
        {row(localize("Sohbetlerimi yönet", "Manage My Chats"), localize("PRİZMA AI üzerinden kayıtlı sohbetlerini görüntüle veya sil", "View or delete your saved chats in PRİZMA AI"), onOpenChat)}
        <View style={s.infoBox}>
          <Text style={s.sectionTitle}>{localize("Kayıtlı Stil Tercihleri", "Saved Style Preferences")}</Text>
          <Text style={s.paragraph}>{localize("Profil bilgilerini görmek ve değiştirmek için PRİZMA İmzam bölümünü kullan.", "Use My PRİZMA Signature to view and update your profile.")}</Text>
          <TouchableOpacity style={s.outlineButton} onPress={() => setPage('signature')}><Text style={s.outlineText}>{localize("PRİZMA İmzamı Aç", "Open My PRİZMA Signature")}</Text></TouchableOpacity>
        </View>
      </View>
    );
  }

  const openSignatureTab=(tab:'Genel Bakış'|'Stil'|'Güzellik'|'AI Tercihlerim')=>{
    setSignatureTab(tab);setPage('signature');void reload();
  };
  return (
    <View style={s.page}>
      <Text style={s.profileEyebrow}>{localize("PRİZMA / KİŞİSEL ALANIM", "PRİZMA / MY PERSONAL SPACE")}</Text>
      <Text style={s.heading}>{localize("Profilim", "My Profile")}</Text>
      <View style={s.profileHero}>
        <View style={s.profileHeroTop}>
          <View style={s.profileAvatar}><PrizmaLineIcon name="profile" size={34} color="#69318A"/></View>
          <View style={{flex:1}}><Text style={s.profileHeroTitle}>{localize("Benim PRİZMA'm", "My PRİZMA")}</Text><Text style={s.profileHeroEmail} numberOfLines={1}>{email}</Text></View>
        </View>
        <Text style={s.profileHeroSub}>{localize("Stilini, güzelliğini ve AI tercihlerini buradan yönet.", "Manage your style, beauty and AI preferences here.")}</Text>
        <TouchableOpacity style={s.profileHeroAction} accessibilityRole="button" onPress={()=>openSignatureTab('Genel Bakış')}>
          <Text style={s.profileHeroActionText}>{localize("PRİZMA İmzamı Gör", "View My PRİZMA Signature")}</Text><Text style={s.profileHeroActionText}>›</Text>
        </TouchableOpacity>
      </View>
      <Text style={s.profileSection}>{localize("Bana Özel", "For Me")}</Text>
      <View style={s.profileTiles}>
        <TouchableOpacity style={[s.profileTile,{backgroundColor:'#F7F0F9'}]} accessibilityRole="button" onPress={()=>openSignatureTab('Stil')}>
          <View style={s.profileTileIcon}><PrizmaLineIcon name="hanger" size={28}/></View>
          <Text style={s.profileTileTitle}>{localize("Stil Profilim", "My Style Profile")}</Text>
          <Text style={s.profileTileValue} numberOfLines={2}>{readable(answers.style)}</Text>
          <Text style={s.profileTileLink}>{localize("Keşfet ›", "Explore ›")}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.profileTile,{backgroundColor:'#FBF0F4'}]} accessibilityRole="button" onPress={()=>openSignatureTab('Güzellik')}>
          <View style={s.profileTileIcon}><PrizmaLineIcon name="bottle" size={28}/></View>
          <Text style={s.profileTileTitle}>{localize("Güzellik Profilim", "My Beauty Profile")}</Text>
          <Text style={s.profileTileValue} numberOfLines={2}>{readable(answers.skin_type)} · {readable(answers.hair_type)}</Text>
          <Text style={s.profileTileLink}>{localize("Keşfet ›", "Explore ›")}</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity style={s.profileAiEntry} onPress={()=>openSignatureTab('AI Tercihlerim')} accessibilityRole="button">
        <View style={s.profileAiIcon}><PrizmaLineIcon name="chat" size={27}/></View>
        <View style={{flex:1}}><Text style={s.profileAiTitle}>{localize("PRİZMA AI Tercihlerim", "My PRİZMA AI Preferences")}</Text><Text style={s.profileAiText}>{learnPreferences?localize("İzin verdiğin stil tercihlerini kullanabilir", "Can use the style preferences you approve"):localize("Kişiselleştirme izinlerin kontrolünde", "Manage your personalization permissions")}</Text></View>
        <Text style={s.chevron}>›</Text>
      </TouchableOpacity>
      <Text style={s.groupLabel}>{localize("HESAP VE AYARLAR", "ACCOUNT AND SETTINGS")}</Text>
      {row(localize("Hesap Bilgilerim", "Account Details"), localize("E-posta ve profil tercihlerin", "Email and profile preferences"), () => setPage('account'))}
      {row(localize("Gizlilik ve Veri Yönetimi", "Privacy and Data"), localize("AI öğrenme izinlerini ve kişisel verilerini yönet", "Manage AI learning permissions and personal data"), () => setPage('privacy'))}
      {row(localize("Premium Üyelik", "Premium Membership"), localize("Planlanan özellikler ve abonelik durumu", "Planned features and subscription status"), () => setPage('premium'))}
      {row(localize("Bildirimler", "Notifications"), localize("Cihaz bildirim izinleri", "Device notification permissions"), () => setPage('notifications'))}
      {row(localize("Uygulama Ayarları", "App Settings"), localize("Açılış ekranı ve erişilebilirlik", "Start screen and accessibility"), () => setPage('settings'))}
      <TouchableOpacity style={s.logout} onPress={onLogout} accessibilityRole="button"><Text style={s.logoutText}>{localize("Çıkış Yap", "Sign Out")}</Text></TouchableOpacity>
      <TouchableOpacity style={s.logout} onPress={onDeleteAccount} accessibilityRole="button"><Text style={s.logoutText}>{localize("Hesabımı Sil", "Delete My Account")}</Text></TouchableOpacity>
      {loading && <ActivityIndicator color={P.purple}/>}
    </View>
  );
}
const s = StyleSheet.create({
 profileEyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1.7,color:'#69318A',marginTop:5},
 profileHero:{backgroundColor:'#F5ECF8',borderRadius:21,padding:18,marginTop:4,gap:13},
 profileHeroTop:{flexDirection:'row',alignItems:'center',gap:14},
 profileAvatar:{width:65,height:65,borderRadius:19,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#E7D8EC'},
 profileHeroTitle:{fontSize:20,fontWeight:'800',color:'#242124'},
 profileHeroEmail:{fontSize:12,color:'#77727B',marginTop:5},
 profileHeroSub:{fontSize:12,color:'#62576A',lineHeight:18},
 profileHeroAction:{backgroundColor:'#69318A',borderRadius:12,minHeight:48,paddingHorizontal:15,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
 profileHeroActionText:{fontSize:13,color:'#FFFFFF',fontWeight:'700'},
 profileSection:{fontSize:17,fontWeight:'800',color:'#242124',marginTop:15},
 profileTiles:{flexDirection:'row',gap:11},
 profileTile:{flex:1,minHeight:172,borderRadius:17,padding:14},
 profileTileIcon:{width:44,height:44,borderRadius:13,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
 profileTileTitle:{fontSize:14,fontWeight:'800',color:'#242124',marginTop:13},
 profileTileValue:{fontSize:11,color:'#6E6872',lineHeight:17,marginTop:5,flex:1},
 profileTileLink:{fontSize:11,fontWeight:'800',color:'#69318A',marginTop:8},
 profileAiEntry:{flexDirection:'row',gap:12,alignItems:'center',borderRadius:17,borderWidth:1,borderColor:'#E6D8EC',padding:14,backgroundColor:'#FFFFFF',marginTop:3},
 profileAiIcon:{height:51,width:51,borderRadius:15,backgroundColor:'#F5EDF9',alignItems:'center',justifyContent:'center'},
 profileAiTitle:{fontSize:14,fontWeight:'800',color:'#242124'},
 profileAiText:{fontSize:11,color:'#6E6872',marginTop:5,lineHeight:16},

 styleDashboard:{gap:13,marginTop:9},
 styleHero:{minHeight:164,borderRadius:21,backgroundColor:'#F8F2FA',padding:20,flexDirection:'row',overflow:'hidden',alignItems:'center'},
 styleHeroCopy:{flex:1,zIndex:2},styleEyebrow:{fontSize:10,color:'#69318A',fontWeight:'800',letterSpacing:1.6,marginBottom:13},
 styleHeroTitle:{fontSize:23,fontWeight:'800',color:'#242124',lineHeight:27},styleHeroCaption:{fontSize:12,color:'#6E6872',lineHeight:18,marginTop:8},
 styleHeroGraphic:{width:90,height:130,position:'relative',marginLeft:7},styleGraphicBand:{height:120,width:43,borderRadius:24,position:'absolute',left:9,top:4,opacity:.85},
 styleGraphicCircle:{position:'absolute',top:40,left:15,width:64,height:64,borderRadius:35,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#D8D6DC'},
 styleFeatureCard:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#D8D6DC',borderRadius:18,padding:16},
 stylePaletteCard:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#D8D6DC',borderRadius:18,padding:16},
 styleCardHead:{flexDirection:'row',alignItems:'center',gap:11,marginBottom:15},
 styleIconBadge:{width:51,height:51,borderRadius:15,backgroundColor:'#F3EAF8',alignItems:'center',justifyContent:'center'},
 styleCardTitle:{fontSize:16,fontWeight:'800',color:'#242124'},styleCardCaption:{fontSize:11,color:'#6E6872',marginTop:4},
 styleEdit:{fontSize:12,fontWeight:'700',color:'#69318A'},styleValue:{fontSize:15,color:'#242124',fontWeight:'700',lineHeight:22},
 styleDivider:{height:1,backgroundColor:'#E9E5E9',marginVertical:15},styleField:{fontSize:11,color:'#6E6872',marginBottom:6,fontWeight:'600'},
 styleDescription:{fontSize:13,color:'#242124',lineHeight:20},
 styleColorBars:{flexDirection:'row',gap:5,height:54,marginTop:17},styleColorBar:{borderRadius:9},
 stylePaletteNote:{fontSize:10,color:'#77727B',marginTop:9,lineHeight:15},
 styleLowerGrid:{flexDirection:'row',gap:10},styleMiniCard:{flex:1,borderRadius:16,padding:14,minHeight:169},
 styleMiniTitle:{fontSize:14,fontWeight:'800',color:'#242124',marginTop:12},
 styleMiniText:{fontSize:12,lineHeight:18,color:'#6E6872',marginTop:6,flex:1},styleMiniLink:{fontSize:11,color:'#69318A',fontWeight:'700',marginTop:9},
 styleFooter:{fontSize:11,color:'#77727B',lineHeight:17,marginTop:3},

 beautyDashboard:{gap:12,marginTop:9},beautyIntro:{backgroundColor:'#FBF8FC',borderRadius:19,padding:18,marginBottom:2},beautyIntroTitle:{fontSize:21,fontWeight:'800',color:'#242124'},beautyIntroSub:{fontSize:12,color:'#6E6872',marginTop:5,lineHeight:19},beautyHeaderDots:{flexDirection:'row',gap:7,marginTop:16},beautyColor:{width:24,height:8,borderRadius:5},
 beautyPanel:{borderWidth:1,borderColor:'#D8D6DC',borderRadius:18,padding:15,backgroundColor:'#FFFFFF'},beautyPanelHeader:{flexDirection:'row',alignItems:'center',gap:11,marginBottom:16},beautyIconWrap:{width:51,height:51,borderRadius:15,alignItems:'center',justifyContent:'center'},beautySectionName:{fontSize:16,fontWeight:'800',color:'#242124'},beautySectionSub:{fontSize:11,color:'#6E6872',marginTop:4},beautyEdit:{fontSize:12,fontWeight:'700',color:'#69318A'},
 beautyInfoGrid:{flexDirection:'row',flexWrap:'wrap',gap:9},beautyInfoItem:{width:'48%',minHeight:67,backgroundColor:'#FAF9FA',borderRadius:12,padding:11},beautyInfoWide:{width:'100%',minHeight:66,backgroundColor:'#FAF9FA',borderRadius:12,padding:11},beautyField:{fontSize:11,color:'#79727C',marginBottom:6},beautyValue:{fontSize:13,fontWeight:'700',color:'#242124',lineHeight:18},beautyNote:{fontSize:11,color:'#77727B',lineHeight:17,marginTop:3},

 swatchRow:{flexDirection:'row',gap:5,marginTop:8},
 swatch:{width:19,height:19,borderRadius:11,borderWidth:1,borderColor:'#D8D6DC'},

 signatureV2:{flexDirection:'row',gap:13,alignItems:'center',borderWidth:1,borderColor:P.border,borderRadius:18,padding:17,backgroundColor:'#FFFFFF',marginVertical:13},
 signatureLogo:{width:67,height:67,borderRadius:34,borderWidth:2,borderColor:P.purple,alignItems:'center',justifyContent:'center'},
 fingerprint:{fontSize:41,color:P.purple},signatureHeading:{fontSize:20,color:P.ink,fontWeight:'800',marginBottom:7},
 signatureSectionHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:10},
 signatureEdit:{fontSize:12,color:P.purple,fontWeight:'700'},
 signatureGrid:{flexDirection:'row',flexWrap:'wrap',gap:9,marginBottom:8},
 signatureGridCard:{width:'48%',minHeight:108,borderWidth:1,borderColor:P.border,borderRadius:15,padding:12,backgroundColor:'#FFFFFF',flexDirection:'row',gap:10,alignItems:'center'},
 signatureGridIcon:{fontSize:24,color:P.purple},
 signatureRow:{minHeight:75,borderWidth:1,borderColor:P.border,borderRadius:15,backgroundColor:'#FFFFFF',flexDirection:'row',gap:12,alignItems:'center',padding:13,marginBottom:3},
 signatureRowIcon:{fontSize:28,color:P.purple,width:35,textAlign:'center'},

  learnedRow:{flexDirection:'row',alignItems:'center',gap:12,minHeight:68,padding:13,borderWidth:1,borderColor:'#D8D6DC',borderRadius:13},
  deleteAction:{color:'#B33F54',fontSize:12,fontWeight:'700'},
  permissionRow:{flexDirection:'row',alignItems:'center',paddingVertical:14,gap:12,borderBottomWidth:1,borderBottomColor:'#D8D6DC'},
  permissionTitle:{fontSize:13,fontWeight:'700',color:'#242124',marginBottom:5},
  switchTrack:{width:44,height:26,borderRadius:14,backgroundColor:'#D8D6DC',padding:3,justifyContent:'center'},
  switchActive:{backgroundColor:'#69318A'},
  switchKnob:{width:20,height:20,borderRadius:10,backgroundColor:'#FFFFFF'},
  switchKnobActive:{alignSelf:'flex-end'},
  feedback:{color:'#69318A',fontSize:12,marginTop:10},
  signatureTabs: { flexDirection: 'row', gap: 7, marginVertical: 8, paddingBottom: 4 },
  signatureTab: { minHeight: 40, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: P.border, alignItems: 'center', justifyContent: 'center', backgroundColor: P.white },
  signatureTabActive: { backgroundColor: P.purple, borderColor: P.purple },
  signatureTabLabel: { fontSize: 12, color: P.muted, fontWeight: '600' },
  signatureTabLabelActive: { color: '#FFFFFF', fontWeight: '700' },
  page: { paddingBottom: 36, gap: 10, backgroundColor:'#FFFFFF' },
  heading: { fontSize: 24, fontWeight: '700', color: P.ink, marginBottom: 2 },
  subtitle: { color: P.muted, fontSize: 13, marginBottom: 8, lineHeight: 20 },
  identity: { backgroundColor: P.white, borderColor: P.border, borderWidth: 1, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 8 },
  avatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: P.purple, fontSize: 30 },
  name: { fontSize: 16, fontWeight: '700', color: P.ink },
  email: { color: P.muted, fontSize: 12, marginTop: 4 },
  groupLabel: { color: P.muted, fontSize: 11, fontWeight: '700', letterSpacing: 1, marginTop: 18, marginBottom: 4 },
  menuRow: { minHeight: 62, borderWidth: 1, borderColor: P.border, borderRadius: 14, backgroundColor: P.white, paddingHorizontal: 15, paddingVertical: 11, flexDirection: 'row', alignItems: 'center' },
  menuCopy: { flex: 1 },
  rowTitle: { color: P.ink, fontSize: 14, fontWeight: '600' },
  rowDetail: { color: P.muted, fontSize: 12, marginTop: 4 },
  chevron: { color: P.purple, fontSize: 25, marginLeft: 10 },
  back: { minHeight: 48, justifyContent: 'center' },
  backText: { color: P.purple, fontSize: 14, fontWeight: '700' },
  signature: { alignItems: 'center', padding: 18, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: P.border, marginBottom: 10 },
  signatureIcon: { fontSize: 30, color: P.purple },
  signatureTitle: { fontSize: 18, color: P.purpleDark, fontWeight: '700', marginTop: 6 },
  signatureDesc: { color: P.muted, fontSize: 12, marginTop: 5, textAlign: 'center' },
  sectionTitle: { color: P.ink, fontSize: 16, fontWeight: '700', marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8 },
  gridCard: { width: '48%', minHeight: 112, padding: 12, borderWidth: 1, borderColor: P.border, backgroundColor: P.white, borderRadius: 14 },
  gridIcon: { color: P.purple, fontSize: 21, marginBottom: 7 },
  gridTitle: { fontSize: 13, fontWeight: '700', color: P.ink },
  gridValue: { color: P.muted, fontSize: 12, marginTop: 5 },
  infoBox: { backgroundColor: P.white, borderWidth: 1, borderColor: P.border, borderRadius: 16, padding: 16, marginBottom: 6 },
  paragraph: { color: P.muted, fontSize: 13, lineHeight: 20 },
  primaryButton: { marginTop: 14, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: P.purple },
  primaryText: { color: P.white, fontWeight: '700', fontSize: 14 },
  outlineButton: { marginTop: 14, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1, borderColor: P.purple },
  outlineText: { color: P.purple, fontWeight: '700', fontSize: 14 },
  logout: { minHeight: 48, borderWidth: 1, borderColor: P.border, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginTop: 12 },
  logoutText: { color: P.danger, fontSize: 14, fontWeight: '700' },
});
