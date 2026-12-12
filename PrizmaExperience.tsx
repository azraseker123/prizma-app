import { localize } from './language';
import PrizmaLineIcon, {type PrizmaLineIconName} from './PrizmaLineIcon';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from './supabase';
import { PRIZMA_COLORS as C } from './theme';

export type PrizmaPage =
  | 'Ana Sayfa' | 'Gardırop' | 'Stil Stüdyosu' | 'Kombin Oluştur' | 'PRİZMA AI' | 'Sanal Deneme'
  | 'Güzellik' | 'Cilt Danışmanı' | 'Bakım Rutini' | 'Bakım Koleksiyonum'
  | 'Cilt Analizi' | 'Alışveriş' | 'Profil' | 'Deneme Fotoğrafım' | 'Stil Takvimi' | 'Valiz AI';

type Go = (page: PrizmaPage) => void;
type Item = { id:string; name:string; category:string; image_path:string; url:string|null };
type Common = { userId:string; onOpen:Go; onSoon:()=>void };
const serif = Platform.OS === 'ios' ? 'Georgia' : 'serif';

function useWardrobePreview(userId:string) {
 const [items,setItems]=useState<Item[]>([]);
 const [count,setCount]=useState<number|null>(null);
 const [busy,setBusy]=useState(true);
 const load=useCallback(async()=>{
  setBusy(true);
  try {
   const {data,error,count:all}=await supabase.from('wardrobe_items')
     .select('id,name,category,image_path',{count:'exact'}).eq('user_id',userId)
     .order('created_at',{ascending:false}).limit(10);
   if(error)throw error;
   setCount(all??0);
   const previews=await Promise.all((data??[]).map(async entry=>{
    const {data:photo}=await supabase.storage.from('wardrobe').createSignedUrl(entry.image_path,1800);
    return {...entry,url:photo?.signedUrl??null} as Item;
   }));
   setItems(previews);
  }catch {setCount(null);setItems([]);}
  finally{setBusy(false);}
 },[userId]);
 useEffect(()=>{void load();},[load]);
 return {items,count,busy,reload:load};
}

function Headline({eyebrow,title,subtitle}:{eyebrow?:string;title:string;subtitle?:string}) {
 return <View style={ui.heading}>
  {eyebrow?<Text style={ui.eyebrow}>{eyebrow}</Text>:null}
  <Text style={ui.title}>{title}</Text>
  {subtitle?<Text style={ui.subtitle}>{subtitle}</Text>:null}
 </View>;
}
function Section({title,action,onAction}:{title:string;action?:string;onAction?:()=>void}) {
 return <View style={ui.sectionHeading}><Text style={ui.sectionTitle}>{title}</Text>{action?<TouchableOpacity accessibilityRole="button" onPress={onAction}><Text style={ui.sectionAction}>{action}  ›</Text></TouchableOpacity>:null}</View>;
}
function IconTile({icon,label,onPress}:{icon:string;label:string;onPress:()=>void}) {
 return <TouchableOpacity accessibilityRole="button" onPress={onPress} style={ui.iconTile}>
  <Text style={ui.tileIcon}>{icon}</Text><Text style={ui.tileLabel}>{label}</Text>
 </TouchableOpacity>;
}
function TextRow({symbol,icon,title,description,onPress}:{symbol?:string;icon?:PrizmaLineIconName;title:string;description?:string;onPress:()=>void}) {
 return <TouchableOpacity accessibilityRole="button" onPress={onPress} style={ui.textRow}>
  <View style={ui.rowIcon}>{icon?<PrizmaLineIcon name={icon} size={29} color="#69318A" stroke={1.8}/>:<Text style={ui.rowIconText}>{symbol}</Text>}</View>
  <View style={{flex:1}}><Text style={ui.rowTitle}>{title}</Text>{description?<Text style={ui.rowDescription}>{description}</Text>:null}</View>
  <Text style={ui.chevron}>›</Text>
 </TouchableOpacity>;
}
function Garment({item,width=95}:{item:Item;width?:number}) {
 return <View style={{width}}>
  <View style={ui.photoBox}>{item.url?<Image source={{uri:item.url}} style={ui.photo} resizeMode="contain"/>:<Text style={ui.fallbackGarment}>▤</Text>}</View>
  <Text numberOfLines={1} style={ui.photoLabel}>{item.name}</Text>
 </View>;
}
function EmptyGarment({label}:{label:string}) {
 return <View style={ui.emptyGarment}><Text style={ui.emptyIcon}>♧</Text><Text style={ui.emptyText}>{label}</Text></View>;
}

export function PrizmaHome({userId,onOpen,displayName}:{displayName?:string}&Common){
 const {items,count,busy}=useWardrobePreview(userId);
 const today=new Date().toLocaleDateString('tr-TR',{day:'numeric',month:'long',weekday:'long'});
 const hour=new Date().getHours();
 const salutation=hour<11?'Günaydın':hour<18?'Merhaba':localize("İyi akşamlar", "Good evening");
 return <View style={ui.page}>
  <View style={ui.homeGreeting}>
   <View style={{flex:1}}><Text style={ui.homeWelcome}>{salutation}{displayName?', '+displayName:''}</Text>
    <Text style={ui.homeWelcomeSubtitle}>{localize("Bugün stiline birlikte yön verelim.", "Let’s plan your style today.")}</Text></View>
   <Text style={ui.homeDate}>{today}</Text>
  </View>
  <View style={ui.homeAgenda}>
   <View style={ui.agendaCalendar}><Text style={ui.agendaDay}>{new Date().getDate()}</Text><Text style={ui.agendaMonth}>{new Date().toLocaleDateString('tr-TR',{month:'short'}).toLocaleUpperCase('tr-TR')}</Text></View>
   <View style={{flex:1}}><Text style={ui.agendaTitle}>{localize("Günlük Planım", "Daily Plan")}</Text><Text style={ui.agendaSubtitle}>{localize("Bugün için kombin ve bakım önerilerini keşfet.", "Explore outfit and beauty ideas for today.")}</Text></View>
   <TouchableOpacity accessibilityRole="button" accessibilityLabel={localize("Günlük stil planını aç", "Open your daily style plan")} onPress={()=>onOpen('PRİZMA AI')} style={ui.agendaAction}><Text style={ui.agendaActionText}>›</Text></TouchableOpacity>
  </View>
  <Section title={localize("Bugünün kombinleri", "Today's outfits")} action={localize("Gardırobuma git", "Go to my wardrobe")} onAction={()=>onOpen('Gardırop')}/>
  <Text style={ui.homeHint}>{localize("Üç farklı stil fikri keşfet; PRİZMA AI ile gardırobundan kombin oluştur.", "Explore three style ideas and create outfits from your wardrobe with PRİZMA AI.")}</Text>
  <View style={ui.homeLooks}>
   {(['Günlük','Rahat','Özenli'] as const).map((label,index)=>(
    <TouchableOpacity accessibilityRole="button" key={label} style={ui.homeLookCard} onPress={()=>onOpen('PRİZMA AI')}>
     <View style={ui.homeLookImage}>
      {busy?<ActivityIndicator color={C.lavender}/>:items[index]?.url?
       <Image source={{uri:items[index].url!}} style={ui.photo} resizeMode="contain"/>:
       <Text style={ui.homeLookFallback}>{index===0?'♧':index===1?'▥':'◇'}</Text>}
     </View>
     <Text style={ui.homeLookTitle}>{label} stil</Text>
     <Text style={ui.homeLookAction}>{localize("Öneri al ›", "Get suggestions ›")}</Text>
    </TouchableOpacity>
   ))}
  </View>
  <View style={ui.homeWardrobeInfo}>
   <Text style={ui.homeWardrobeCount}>{count===null?localize("Gardırobunu keşfet", "Explore your wardrobe"):count+' parça kayıtlı'}</Text>
   <TouchableOpacity accessibilityRole="button" onPress={()=>onOpen('Stil Stüdyosu')}><Text style={ui.sectionAction}>{localize("Stil Stüdyosu ›", "Style Studio ›")}</Text></TouchableOpacity>
  </View>
  <Section title={localize("Günlük bakımım", "My daily care")}/>
  <TextRow symbol="◯" title={localize("Sabah ve akşam rutinim", "My morning and evening routines")} description={localize("Bakım adımlarını görüntüle ve düzenle", "View and edit your routine steps")} onPress={()=>onOpen('Bakım Rutini')}/>
  <Section title={localize("Güzellik danışmanım", "My Beauty Advisor")} action={localize("Tümünü gör", "See all")} onAction={()=>onOpen('Güzellik')}/>
  <View style={ui.shortcutRow}>
   <IconTile icon="◉" label={localize("Cilt", "Skin")} onPress={()=>onOpen('Cilt Danışmanı')}/>
   <IconTile icon="〰" label={localize("Saç", "Hair")} onPress={()=>onOpen('Güzellik')}/>
   <IconTile icon="♡" label={localize("Makyaj", "Makeup")} onPress={()=>onOpen('Güzellik')}/>
  </View>
  <TouchableOpacity accessibilityRole="button" style={ui.homeAICard} onPress={()=>onOpen('PRİZMA AI')}>
   <View style={ui.homeAiCircle}><Text style={ui.homeAiGlyph}>◎</Text></View>
   <View style={{flex:1}}><Text style={ui.homeAiTitle}>PRİZMA AI</Text><Text style={ui.homeAiSubtitle}>{localize("Stil ve güzellik üzerine kişisel öneriler al.", "Get personalized style and beauty suggestions.")}</Text></View>
   <Text style={ui.chevron}>›</Text>
  </TouchableOpacity>
 </View>;
}

export function PrizmaStudio({userId,onOpen,onSoon}:Common){
 const {items,count,busy,reload}=useWardrobePreview(userId);
 return <View style={ui.page}>
  <Headline title={localize("Stil Stüdyosu", "Style Studio")} subtitle={localize("Gardırobunu yönet, kendi kombinlerini oluştur ve üzerinde dene.", "Manage your wardrobe, create outfits and try them on.")}/>
  <View style={ui.stats}>
   <View style={{flex:1}}><Text style={ui.statCaption}>{localize("GARDIROBUNDA", "IN YOUR WARDROBE")}</Text><Text style={ui.statBig}>{count===null?'—':count} <Text style={ui.statUnit}>{localize("parça", "items")}</Text></Text></View>
   <View style={ui.statsDivider}/>
   <TouchableOpacity onPress={()=>onOpen('Gardırop')} style={{flex:1,paddingLeft:15}}><Text style={ui.statCaption}>{localize("DİJİTAL DOLABIN", "YOUR DIGITAL WARDROBE")}</Text><Text style={ui.statLink}>{localize("Parçaları keşfet  ›", "Browse items ›")}</Text></TouchableOpacity>
  </View>
  <Section title={localize("Öne çıkan parçaların", "Featured pieces")} action={localize("Tümünü gör", "See all")} onAction={()=>onOpen('Gardırop')}/>
  {busy?<ActivityIndicator color={C.lavender}/>:items.length?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:9,paddingBottom:8}}>{items.map(x=><TouchableOpacity key={x.id} onPress={()=>onOpen('Gardırop')}><Garment item={x}/></TouchableOpacity>)}</ScrollView>:<TouchableOpacity onPress={()=>onOpen('Gardırop')}><EmptyGarment label={localize("Gardırobun boş. İlk parçanı ekle →", "Your wardrobe is empty. Add your first item →")}/></TouchableOpacity>}
  <TouchableOpacity style={ui.primaryCTA} onPress={()=>onOpen('Kombin Oluştur')}><Text style={ui.primaryCTAText}>{localize("Kombin oluştur", "Create an outfit")}</Text><Text style={ui.primaryCTAText}>→</Text></TouchableOpacity>
  <TouchableOpacity style={ui.studioFeature} onPress={()=>onOpen('Sanal Deneme')}>
   <View style={ui.studioFeatureIcon}><PrizmaLineIcon name="scan" size={33} color="#69318A" stroke={1.8}/></View>
   <View style={{flex:1}}><Text style={ui.rowTitle}>{localize("Sanal Deneme", "Virtual Try-On")}</Text><Text style={ui.rowDescription}>{localize("Kendi fotoğrafında kıyafetleri gör", "See how clothes look on your own photo")}</Text></View>
   <Text style={ui.chevron}>›</Text>
  </TouchableOpacity>
  <Section title={localize("Stil araçların", "Your style tools")}/>
  <TextRow icon="hanger" title={localize("Kombin önerileri", "Outfit suggestions")} description={localize("Gardırobundaki parçalarla yeni fikirler", "New ideas with pieces from your wardrobe")} onPress={()=>onOpen('Kombin Oluştur')}/>
  <TextRow icon="bag" title={localize("Alışveriş kararı", "Shopping Decision")} description={localize("Bir ürün almadan önce değerlendir", "Evaluate a product before buying it")} onPress={()=>onOpen('Alışveriş')}/>
  <TextRow icon="chat" title={localize("PRİZMA AI sohbet", "PRİZMA AI Chat")} description={localize("Moda ve güzellik üzerine konuş", "Chat about fashion and beauty")} onPress={()=>onOpen('PRİZMA AI')}/>
  <TouchableOpacity style={ui.studioCalendarEntry} accessibilityRole="button" onPress={()=>onOpen('Stil Takvimi')}>
   <View style={ui.studioCalendarIcon}><PrizmaLineIcon name="calendar" size={29} color="#69318A" stroke={1.8}/></View>
   <View style={{flex:1}}><Text style={ui.studioCalendarTitle}>{localize("Stil Takvimim", "My Style Calendar")}</Text><Text style={ui.studioCalendarSub}>{localize("Etkinlik ekle, tarihleri planla ve kombin önerileri al", "Add events, plan dates, and get outfit ideas")}</Text></View>
   <Text style={ui.chevron}>›</Text>
  </TouchableOpacity>
  <TextRow icon="suitcase" title={localize("Valiz AI", "Packing AI")} description={localize("Seyahatine uygun kombinler ve valiz listesi hazırla", "Plan outfits and a packing list for your trip")} onPress={()=>onOpen('Valiz AI')}/>
 </View>;
}

export function PrizmaBeauty({onOpen,onBeautyCategory}:{onOpen:Go;onBeautyCategory:(v:'skin'|'hair'|'makeup')=>void}){
 const choose=(key:'skin'|'hair'|'makeup')=>{onBeautyCategory(key);onOpen('Cilt Danışmanı');};
 return <View style={ui.beautyV2}>
  <Headline title={localize("Güzellik", "Beauty")} subtitle={localize("Cilt, saç ve makyaj dünyan tek bir yerde.", "Your skincare, haircare and makeup in one place.")}/>
  <Text style={ui.beautyV2Section}>{localize("Güzellik Alanların", "Beauty Categories")}</Text>
  <View style={ui.beautyV2Categories}>
   <IconTile icon="◉" label={localize("Cilt", "Skin")} onPress={()=>choose('skin')}/>
   <IconTile icon="〰" label={localize("Saç", "Hair")} onPress={()=>choose('hair')}/>
   <IconTile icon="♡" label={localize("Makyaj", "Makeup")} onPress={()=>choose('makeup')}/>
  </View>
  <Text style={ui.beautyV2Section}>{localize("Güzellik Profilim", "My Beauty Profile")}</Text>
  <TouchableOpacity style={ui.beautyV2Profile} onPress={()=>onOpen('Profil')} accessibilityRole="button">
   <Text style={ui.beautyV2ProfileIcon}>◎</Text>
   <View style={{flex:1}}><Text style={ui.beautyV2ProfileTitle}>{localize("PRİZMA İmzam", "My PRİZMA Signature")}</Text>
    <Text style={ui.beautyV2ProfileSub}>{localize("Cilt, saç ve makyaj tercihlerini yönet", "Manage your skin, hair, and makeup preferences")}</Text></View>
   <Text style={ui.chevron}>›</Text>
  </TouchableOpacity>
  <Text style={ui.beautyV2Section}>{localize("Sana Özel Öneriler", "Recommendations for You")}</Text>
  <TouchableOpacity style={ui.beautyV2Recommendation} onPress={()=>choose('skin')} accessibilityRole="button">
   <View style={ui.beautyV2RecoSymbol}><Text style={ui.beautyV2RecoGlyph}>◯</Text></View>
   <View style={{flex:1}}>
    <Text style={ui.beautyV2RecoTitle}>{localize("PRİZMA AI Güzellik Danışmanı", "PRİZMA AI Beauty Advisor")}</Text>
    <Text style={ui.beautyV2RecoSub}>{localize("Ürünleri öner, incele ve koleksiyonuna ekle", "Find, review, and save products to your collection")}</Text>
   </View>
   <Text style={ui.chevron}>›</Text>
  </TouchableOpacity>
  <Text style={ui.beautyV2Section}>{localize("Bakım ve Koleksiyon", "Routine and Collection")}</Text>
  <View style={ui.beautyV2Grid}>
   <TouchableOpacity style={ui.beautyV2Tile} onPress={()=>onOpen('Bakım Rutini')}>
    <Text style={ui.beautyV2TileIcon}>☼</Text>
    <Text style={ui.beautyV2TileTitle}>{localize("Bakım Rutinim", "My Care Routine")}</Text>
    <Text style={ui.beautyV2TileSub}>{localize("Sabah / Akşam", "Morning / Evening")}</Text>
   </TouchableOpacity>
   <TouchableOpacity style={ui.beautyV2Tile} onPress={()=>onOpen('Bakım Koleksiyonum')}>
    <Text style={ui.beautyV2TileIcon}>▤</Text>
    <Text style={ui.beautyV2TileTitle}>{localize("Ürün Koleksiyonum", "My Product Collection")}</Text>
    <Text style={ui.beautyV2TileSub}>{localize("Sahip Olduklarım / İstek Listem", "Owned Products / Wishlist")}</Text>
   </TouchableOpacity>
  </View>
  <TouchableOpacity style={ui.beautyV2Footer} onPress={()=>onOpen('Cilt Analizi')} accessibilityRole="button">
   <Text style={ui.beautyV2FooterText}>Cilt Tipi Rehberi ve Analiz</Text>
   <Text style={ui.chevron}>›</Text>
  </TouchableOpacity>
  <Text style={ui.footnote}>{localize("ⓘ AI hata yapabilir. Ürün içeriklerini ve ambalaj talimatlarını kontrol et.", "ⓘ AI can make mistakes. Check product ingredients and packaging directions.")}</Text>
 </View>;
}

export function PrizmaProfile({email,onOpen,onEdit,onLogout,onSoon}:{
 email:string;onOpen:Go;onEdit:()=>void;onLogout:()=>void;onSoon:()=>void;
}){
 const initial=(email.trim().charAt(0)||'P').toLocaleUpperCase('tr-TR');
 return <View style={ui.page}>
  <Headline title="Profilim"/>
  <View style={ui.profileHero}>
   <View style={ui.avatar}><Text style={ui.avatarInitial}>{initial}</Text></View>
   <View style={{flex:1}}><Text style={ui.profileName}>{email.split('@')[0]||'PRİZMA'}</Text>
    <Text style={ui.profileEmail} numberOfLines={1}>{email}</Text>
    <TouchableOpacity onPress={onEdit}><Text style={ui.signatureLink}>{localize("PRİZMA İmzam  ›", "My PRİZMA Signature ›")}</Text></TouchableOpacity>
   </View>
  </View>
  <Section title={localize("Kişisel alanım", "My personal space")}/>
  <TextRow symbol="◯" title={localize("PRİZMA İmzam", "My PRİZMA Signature")} description={localize("Stil, cilt ve renk tercihlerini düzenle", "Edit your style, skin and color preferences")} onPress={onEdit}/>
  <TextRow symbol="♧" title={localize("Gardırobum ve kombinlerim", "My wardrobe and outfits")} onPress={()=>onOpen('Gardırop')}/>
  <TextRow symbol="▣" title={localize("Denemelerim ve kullanım geçmişim", "My try-ons and usage history")} onPress={()=>onOpen('Sanal Deneme')}/>
  <TextRow symbol="▤" title={localize("Ürün koleksiyonum", "My product collection")} onPress={()=>onOpen('Bakım Koleksiyonum')}/>
  <Section title={localize("Hesabım", "My account")}/>
  <TextRow symbol="♕" title="PRİZMA Premium" description={localize("Abonelik sistemi hazırlanıyor", "Subscriptions are coming soon")} onPress={onSoon}/>
  <TextRow symbol="▢" title={localize("Sanal deneme fotoğrafım", "My virtual try-on photo")} onPress={()=>onOpen('Deneme Fotoğrafım')}/>
  <TextRow symbol="⚙" title="Gizlilik ve ayarlar" description={localize("Hesap ayarları bölümü hazırlanıyor", "Account settings are coming soon")} onPress={onSoon}/>
  <TextRow symbol="?" title={localize("Yardım ve destek", "Help and support")} description={localize("Destek merkezi hazırlanıyor", "The help center is coming soon")} onPress={onSoon}/>
  <TouchableOpacity style={ui.logout} onPress={onLogout}><Text style={ui.logoutLabel}>{localize("Çıkış yap  →", "Sign Out →")}</Text></TouchableOpacity>
 </View>;
}

const ui=StyleSheet.create({
 studioCalendarEntry:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#F8F2FB',borderWidth:1,borderColor:'#EBDBF1',borderRadius:17,padding:14,marginTop:21},
 studioCalendarIcon:{width:56,height:56,borderRadius:15,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
 studioCalendarTitle:{fontSize:16,color:'#242124',fontWeight:'800'},
 studioCalendarSub:{fontSize:12,color:'#6E6872',lineHeight:18,marginTop:4},

 beautyV2:{paddingTop:5,paddingBottom:28},
 beautyV2Section:{fontSize:18,fontWeight:'700',color:C.ink,marginTop:21,marginBottom:12},
 beautyV2Categories:{flexDirection:'row',gap:9},
 beautyV2Profile:{flexDirection:'row',alignItems:'center',gap:12,minHeight:80,padding:14,borderRadius:16,borderWidth:1,borderColor:C.border,backgroundColor:C.white},
 beautyV2ProfileIcon:{fontSize:30,color:C.lavender},
 beautyV2ProfileTitle:{fontSize:15,fontWeight:'700',color:C.ink},
 beautyV2ProfileSub:{fontSize:12,color:C.muted,marginTop:5},
 beautyV2Recommendation:{flexDirection:'row',alignItems:'center',gap:12,minHeight:88,padding:13,borderRadius:16,borderWidth:1,borderColor:C.border,backgroundColor:C.white},
 beautyV2RecoSymbol:{height:53,width:53,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:C.pale},
 beautyV2RecoGlyph:{fontSize:25,color:C.lavender},
 beautyV2RecoTitle:{fontSize:14,fontWeight:'700',color:C.ink},
 beautyV2RecoSub:{fontSize:11,color:C.muted,lineHeight:16,marginTop:5},
 beautyV2Grid:{flexDirection:'row',gap:10},
 beautyV2Tile:{flex:1,minHeight:123,padding:13,borderWidth:1,borderColor:C.border,borderRadius:16,backgroundColor:C.white},
 beautyV2TileIcon:{fontSize:24,color:C.lavender,marginBottom:11},
 beautyV2TileTitle:{fontSize:13,fontWeight:'700',color:C.ink},
 beautyV2TileSub:{fontSize:11,color:C.muted,marginTop:5,lineHeight:16},
 beautyV2Footer:{minHeight:57,marginTop:12,borderWidth:1,borderColor:C.border,borderRadius:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:14},
 beautyV2FooterText:{fontSize:13,fontWeight:'700',color:C.ink},

 homeHint:{fontSize:12,lineHeight:18,color:C.muted,marginBottom:10},
 homeLooks:{flexDirection:'row',gap:9},
 homeLookCard:{flex:1,padding:7,borderRadius:15,backgroundColor:C.white,borderWidth:1,borderColor:C.border},
 homeLookImage:{height:92,backgroundColor:C.pale,borderRadius:11,alignItems:'center',justifyContent:'center',overflow:'hidden'},
 homeLookFallback:{fontSize:29,color:C.lavender},
 homeLookTitle:{fontSize:12,fontWeight:'700',color:C.ink,marginTop:8},
 homeLookAction:{fontSize:11,color:C.lavender,marginTop:3},
 homeWardrobeInfo:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingTop:12},
 homeWardrobeCount:{fontSize:12,color:C.muted},
 agendaAction:{height:42,width:35,alignItems:'center',justifyContent:'center'},
 agendaActionText:{color:C.lavender,fontSize:27},
 homeAICard:{borderWidth:1,borderColor:C.border,borderRadius:16,backgroundColor:C.pale,flexDirection:'row',alignItems:'center',gap:11,padding:14,marginTop:22},
 homeAiCircle:{height:43,width:43,borderRadius:22,borderWidth:3,borderColor:C.lavender,backgroundColor:C.white,alignItems:'center',justifyContent:'center'},
 homeAiGlyph:{fontSize:25,color:C.lavender},
 homeAiTitle:{fontSize:15,fontWeight:'700',color:C.ink},
 homeAiSubtitle:{fontSize:12,color:C.muted,marginTop:3},

 page:{paddingTop:4,paddingBottom:30},
 homeGreeting:{flexDirection:'row',alignItems:'flex-start',gap:10,marginTop:5,marginBottom:19},
 homeWelcome:{fontWeight:'700',color:C.ink,fontSize:24,lineHeight:30},
 homeWelcomeSubtitle:{fontSize:12,color:'#655A72',marginTop:5,lineHeight:17},
 homeDate:{fontSize:10,color:'#6D5D7E',maxWidth:87,textAlign:'right',lineHeight:15,marginTop:3},
 homeAgenda:{flexDirection:'row',gap:13,alignItems:'center',padding:14,borderRadius:17,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:C.border},
 agendaCalendar:{height:55,width:52,backgroundColor:'#FFFFFF',borderRadius:13,justifyContent:'center',alignItems:'center'},
 agendaDay:{fontFamily:serif,fontSize:22,color:C.navy,lineHeight:25},
 agendaMonth:{fontSize:10,fontWeight:'800',color:'#774291'},
 agendaTitle:{fontSize:13,color:C.navy,fontWeight:'800'},
 agendaSubtitle:{fontSize:11,color:'#756780',marginTop:4,lineHeight:16},
 homeLuggage:{marginTop:19,flexDirection:'row',alignItems:'center',backgroundColor:'#69318A',borderRadius:16,padding:16,gap:12},
 luggageIcon:{fontSize:31,color:'#F3EAF8'},
 luggageTitle:{fontFamily:serif,fontSize:18,fontWeight:'600',color:'#FFFFFF'},
 luggageSubtitle:{fontSize:11,color:'#F2DDF8',marginTop:4},
 luggageArrow:{fontSize:27,color:'#FFFFFF'},
 todaySuggestion:{flexDirection:'row',alignItems:'center',gap:11,backgroundColor:'#FFFFFF',borderRadius:17,padding:10},
 suggestionImages:{width:119,height:88,flexDirection:'row',gap:3,alignItems:'center'},
 suggestionImage:{flex:1,height:85,backgroundColor:'#FFFFFF',borderRadius:7,overflow:'hidden'},
 suggestionPlaceholder:{width:100,height:80,backgroundColor:'#E7D5EF',borderRadius:10,justifyContent:'center',alignItems:'center'},
 suggestionPlaceholderIcon:{fontSize:31,color:'#69318A'},
 todaySuggestionTitle:{fontSize:12,fontWeight:'800',color:C.navy,lineHeight:16},
 todaySuggestionSub:{fontSize:10,color:'#70637B',marginTop:5,lineHeight:15},
 todayArrow:{fontSize:20,color:'#69318A'},

 heading:{marginBottom:22},
 eyebrow:{fontSize:10,letterSpacing:1.5,color:'#69318A',fontWeight:'800',marginBottom:9},
 title:{fontSize:24,lineHeight:31,color:C.ink,fontWeight:'700'},
 subtitle:{fontSize:13,lineHeight:20,color:'#695D76',marginTop:7},
 sectionHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:12,marginTop:24},
 sectionTitle:{fontSize:18,fontWeight:'700',color:C.ink},
 sectionAction:{fontSize:12,color:'#69318A',fontWeight:'800'},
 chips:{flexDirection:'row',gap:8,marginBottom:18,flexWrap:'wrap'},
 chip:{paddingHorizontal:16,paddingVertical:10,borderRadius:22,borderWidth:1,borderColor:'#D8D6DC',backgroundColor:'#FFFFFF'},
 chipActive:{backgroundColor:'#69318A',borderColor:'#69318A'},
 chipLabel:{fontWeight:'700',fontSize:12,color:C.navy},
 chipLabelActive:{color:'#FFF'},
 homeFeature:{backgroundColor:'#F0E5F6',borderRadius:24,overflow:'hidden',minHeight:215,padding:18,marginBottom:15},
 homeFeatureText:{maxWidth:'67%',zIndex:1},
 featureTitle:{fontFamily:serif,fontSize:23,lineHeight:28,color:C.navy,marginTop:7,marginBottom:18},
 roundCTA:{alignSelf:'flex-start',backgroundColor:'#69318A',borderRadius:24,paddingVertical:11,paddingHorizontal:14},
 roundCTAText:{fontWeight:'800',fontSize:12,color:'#FFF'},
 featureLooks:{position:'absolute',right:11,bottom:13,top:18,width:'38%',justifyContent:'center',alignItems:'center',gap:3},
 featurePhoto:{height:56,width:'100%',backgroundColor:'#FFF',borderRadius:12,overflow:'hidden'},
 photo:{height:'100%',width:'100%'},
 featureEmpty:{padding:10,alignItems:'center',gap:8},
 featureEmptyIcon:{fontSize:38,color:'#7F5599'},
 featureEmptyText:{textAlign:'center',fontSize:11,color:'#6E557E'},
 summaryStrip:{flexDirection:'row',alignItems:'center',backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#D8D6DC',borderRadius:16,padding:14,gap:10},
 summaryLabel:{color:'#70647D',fontSize:11},
 summaryValue:{fontWeight:'800',fontSize:15,color:C.navy,flex:1},
 shortcutRow:{flexDirection:'row',gap:8},
 iconTile:{flex:1,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:C.border,borderRadius:16,paddingVertical:16,paddingHorizontal:3,alignItems:'center',justifyContent:'center',minHeight:84},
 tileIcon:{fontSize:27,color:'#69318A',marginBottom:6},
 tileLabel:{fontSize:10,fontWeight:'800',color:C.navy,textAlign:'center'},
 wideEditorial:{minHeight:150,backgroundColor:'#FFFFFF',borderRadius:22,overflow:'hidden',padding:19,flexDirection:'row',alignItems:'center'},
 editorialEyebrow:{fontSize:10,color:'#78558E',fontWeight:'800',letterSpacing:1},
 editorialTitle:{fontFamily:serif,fontSize:23,color:C.navy,lineHeight:29,marginTop:8},
 editorialLink:{color:'#5E247E',fontSize:12,fontWeight:'800',marginTop:12},
 editorialArt:{width:81,height:100,borderWidth:2,borderColor:'#D7BDE7',backgroundColor:'#E5D4F0',borderRadius:27,alignItems:'center',justifyContent:'center',transform:[{rotate:'-8deg'}]},
 editorialArtText:{fontSize:43,color:'#602784'},
 bottomLinkRow:{flexDirection:'row',gap:9,marginTop:12},
 miniLink:{flex:1,backgroundColor:'#FFF',borderWidth:1,borderColor:'#D8D6DC',borderRadius:15,paddingVertical:14,paddingHorizontal:9,alignItems:'center'},
 miniLinkIcon:{fontSize:24,color:'#76348D'},
 miniLinkText:{fontSize:11,fontWeight:'700',color:C.navy,marginTop:6},
 stats:{flexDirection:'row',alignItems:'center',backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#D8D6DC',borderRadius:18,padding:18},
 statsDivider:{width:1,height:52,backgroundColor:'#D7C9DE'},
 statCaption:{fontSize:9,letterSpacing:1,color:'#7E6A8B',fontWeight:'800'},
 statBig:{fontFamily:serif,fontSize:27,color:C.navy,marginTop:4},
 statUnit:{fontSize:15},
 statLink:{fontSize:12,color:'#69318A',fontWeight:'800',marginTop:9},
 photoBox:{height:116,borderRadius:13,backgroundColor:'#F5F0F7',overflow:'hidden',justifyContent:'center',alignItems:'center'},
 fallbackGarment:{fontSize:30,color:'#A68AB8'},
 photoLabel:{fontSize:10,color:C.navy,marginTop:6,fontWeight:'600'},
 emptyGarment:{padding:26,borderRadius:16,borderWidth:1,borderColor:'#E7D9ED',alignItems:'center',backgroundColor:'#FFFFFF'},
 emptyIcon:{color:'#75538D',fontSize:30},emptyText:{marginTop:5,fontSize:12,color:'#766581',textAlign:'center'},
 primaryCTA:{marginTop:17,borderRadius:16,backgroundColor:'#69318A',paddingVertical:15,paddingHorizontal:18,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 primaryCTAText:{color:'#FFF',fontWeight:'800',fontSize:13},
 studioFeature:{flexDirection:'row',alignItems:'center',backgroundColor:'#FFFFFF',borderRadius:17,padding:15,gap:12,marginTop:12},
 studioFeatureIcon:{height:52,width:52,borderRadius:13,backgroundColor:'#F7F0FA',alignItems:'center',justifyContent:'center'},
 textRow:{flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderBottomColor:'#D8D6DC',paddingVertical:13,gap:12},
 rowIcon:{height:44,width:44,borderRadius:12,backgroundColor:'#F4EDF9',alignItems:'center',justifyContent:'center'},
 rowIconText:{color:'#69318A',fontSize:23},
 rowTitle:{fontSize:14,fontWeight:'800',color:C.navy},
 rowDescription:{fontSize:11,color:'#786A84',marginTop:4,lineHeight:16},
 chevron:{color:'#3F2B55',fontSize:25},
 footnote:{fontSize:11,color:'#85788E',lineHeight:17,marginTop:12},
 beautyFeature:{borderRadius:22,padding:18,backgroundColor:'#FFFFFF',overflow:'hidden'},
 beautyBottles:{height:115,flexDirection:'row',justifyContent:'center',alignItems:'flex-end',gap:15,marginBottom:14},
 beautyBottleTall:{height:101,width:48,borderRadius:12,backgroundColor:'#7C458D',borderWidth:5,borderColor:'#D7B8DE'},
 beautyBottleShort:{height:76,width:51,borderRadius:13,backgroundColor:'#FFFFFF',borderWidth:4,borderColor:'#CBA7D7'},
 beautyJar:{height:47,width:68,borderRadius:15,backgroundColor:'#A677BB',borderTopWidth:13,borderTopColor:'#E6D3EE'},
 beautyFeatureEyebrow:{color:'#773F8C',fontWeight:'800',fontSize:10,letterSpacing:1.1},
 beautyFeatureTitle:{fontFamily:serif,fontSize:25,color:C.navy,marginTop:6},
 beautyFeatureSub:{fontSize:12,color:'#6B5C78',marginTop:6,lineHeight:18},
 profileHero:{flexDirection:'row',alignItems:'center',padding:20,backgroundColor:'#FFFFFF',borderRadius:19,gap:15},
 avatar:{height:70,width:70,borderRadius:35,backgroundColor:'#E2D0E8',alignItems:'center',justifyContent:'center'},
 avatarInitial:{fontFamily:serif,fontSize:32,color:'#56216D'},
 profileName:{fontFamily:serif,fontSize:21,color:C.navy},
 profileEmail:{fontSize:11,color:'#7A6A83',marginTop:4},
 signatureLink:{fontWeight:'800',fontSize:12,color:'#693282',marginTop:10},
 logout:{borderWidth:1,borderColor:'#D5BDD9',borderRadius:15,padding:17,alignItems:'center',marginTop:26},
 logoutLabel:{color:'#5B2C74',fontWeight:'800',fontSize:13},
});
