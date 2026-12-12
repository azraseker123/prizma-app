import { localizeLabel } from './language';
import { getLanguage, localize } from './language';
import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {ActivityIndicator,Image,ScrollView,StyleSheet,Text,TextInput,TouchableOpacity,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {supabase} from './supabase';

export type CalendarEvent={
 id:string;date:string;time:string;title:string;category:string;notes:string;outfitId:string|null;
};
type Outfit={id:string;name:string};
type SuggestedLook={name:string;description:string;item_ids:string[]};
type Garment={id:string;name:string;image_path:string|null;imageUrl:string|null};
type Props={userId:string;onBack:()=>void;onPlanChange?:(date:string,summary:string)=>void;onOpenStudio?:()=>void};
const PURPLE='#69318A',BORDER='#D8D6DC',MUTED='#77727B',INK='#242124';
const categories=['Günlük','Okul','İş','Buluşma','Davet','Seyahat','Diğer'];
const categoryColors:Record<string,string>={Günlük:'#9A73AF',Okul:'#567DA3',İş:'#8172A1',Buluşma:'#D08DA3',Davet:'#D6A462',Seyahat:'#65A59B',Diğer:'#A3A3A3'};
const dateKey=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const key=(userId:string)=>'prizma-v2:'+userId+':calendar-events';
export async function readCalendarEvents(userId:string):Promise<CalendarEvent[]>{
 try{
  const raw=await AsyncStorage.getItem(key(userId));
  const list:unknown=raw?JSON.parse(raw):[];
  return Array.isArray(list)?list.filter((e):e is CalendarEvent=>e!==null&&typeof e==='object'&&typeof e.id==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&typeof e.title==='string'):[];
 }catch{return [];}
}
export default function PrizmaCalendar({userId,onBack,onPlanChange,onOpenStudio}:Props){
 const [month,setMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1));
 const [selected,setSelected]=useState(()=>dateKey(new Date()));
 const [events,setEvents]=useState<CalendarEvent[]>([]);
 const [outfits,setOutfits]=useState<Outfit[]>([]);
 const [busy,setBusy]=useState(true),[editing,setEditing]=useState<string|null>(null),[adding,setAdding]=useState(false);
 const [title,setTitle]=useState(''),[time,setTime]=useState(''),[category,setCategory]=useState('Günlük'),[notes,setNotes]=useState(''),[outfitId,setOutfitId]=useState<string|null>(null);
 const [feedback,setFeedback]=useState('');
 const [generating,setGenerating]=useState(false);
 const [suggestions,setSuggestions]=useState<SuggestedLook[]>([]);
 const [wardrobe,setWardrobe]=useState<Garment[]>([]);
 const [recommendationError,setRecommendationError]=useState('');
 const [savingLook,setSavingLook]=useState<number|null>(null);
 const [recommendationTargetId,setRecommendationTargetId]=useState<string|null>(null);
 const reload=useCallback(async()=>{
   setBusy(true);
   try{
    const [saved,db]=await Promise.all([readCalendarEvents(userId),
     supabase.from('wardrobe_outfits').select('id,name').eq('user_id',userId).order('created_at',{ascending:false}).limit(100)]);
    setEvents(saved);if(!db.error)setOutfits((db.data||[]) as Outfit[]);
   }finally{setBusy(false);}
 },[userId]);
 useEffect(()=>{void reload();},[reload]);
 const selectedEvents=useMemo(()=>events.filter(e=>e.date===selected).sort((a,b)=>a.time.localeCompare(b.time)),[events,selected]);
 const firstWeekday=(month.getDay()+6)%7,daysInMonth=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
 const dates=Array.from({length:Math.ceil((firstWeekday+daysInMonth)/7)*7},(_,i)=>{const date=new Date(month.getFullYear(),month.getMonth(),i-firstWeekday+1);return {date,key:dateKey(date),inMonth:date.getMonth()===month.getMonth()};});
 const reset=()=>{setEditing(null);setAdding(false);setTitle('');setTime('');setNotes('');setCategory('Günlük');setOutfitId(null);setFeedback('');setSuggestions([]);setRecommendationError('');};
 const startAdd=()=>{reset();setAdding(true);};
 const startEdit=(e:CalendarEvent)=>{setSelected(e.date);setEditing(e.id);setAdding(true);setTitle(e.title);setTime(e.time);setNotes(e.notes||'');setCategory(e.category||'Günlük');setOutfitId(e.outfitId||null);};
 const persist=async(next:CalendarEvent[])=>{
   await AsyncStorage.setItem(key(userId),JSON.stringify(next));
   setEvents(next);
   const today=dateKey(new Date());
   const text=next.filter(e=>e.date===today).sort((a,b)=>a.time.localeCompare(b.time)).map(e=>(e.time?e.time+' ':'')+e.title).join(' · ');
   onPlanChange?.(today,text);
 };
 const save=async()=>{
  if(!title.trim()){setFeedback(localize("Etkinlik adını yaz.", "Enter an event name."));return;}
  if(time.trim()&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time.trim())){setFeedback('Saat için SS:DD biçimini kullan (ör. 18:30).');return;}
  setBusy(true);
  try{
   const newEvent:CalendarEvent={id:editing||Date.now()+'-'+Math.random().toString(36).slice(2,8),date:selected,time:time.trim(),title:title.trim().slice(0,90),category,notes:notes.trim().slice(0,350),outfitId};
   const next=editing?events.map(e=>e.id===editing?newEvent:e):[...events,newEvent];
   await persist(next);reset();
   if(!newEvent.outfitId){void recommend(newEvent);}
  }catch{setFeedback(localize("Etkinlik kaydedilemedi.", "Could not save the event."));}finally{setBusy(false);}
 };
 const remove=async(id:string)=>{
  setBusy(true);try{await persist(events.filter(e=>e.id!==id));reset();}catch{setFeedback(localize("Etkinlik silinemedi.", "Could not delete the event."));}finally{setBusy(false);}
 };
 const recommend=async(event?:CalendarEvent)=>{
   if(generating||savingLook!==null)return;
   const chosen=event??{title:title.trim(),time:time.trim(),category,notes:notes.trim(),date:selected};
   if(!chosen.title.trim()){setRecommendationError(localize("Önce etkinliğin adını yaz.", "Enter the event name first."));return;}
   setRecommendationTargetId(event?.id||null);
   setGenerating(true);setRecommendationError('');setSuggestions([]);
   try{
     const {data:closet,error:closetError}=await supabase.from('wardrobe_items').select('id,name,image_path').eq('user_id',userId);
     if(closetError)throw closetError;
     const rows=(closet||[]) as {id:string;name:string;image_path:string|null}[];
     if(rows.length<2){setRecommendationError(localize("AI kombin önermek için gardırobuna en az iki parça eklemelisin.", "Add at least two wardrobe items for AI outfit suggestions."));return;}
     setWardrobe(rows.map(row=>({...row,imageUrl:null})));
     const occasion=[chosen.title,chosen.category,chosen.date,chosen.time,chosen.notes].filter(Boolean).join(' · ').slice(0,300);
     const {data,error}=await supabase.functions.invoke('generate-outfits',{
       body:{ language: getLanguage(), occasion,style:'Bu takvim etkinliğine uygun; gardıroptaki gerçek parçalarla üç farklı kullanılabilir kombin. Hava veya kıyafet kodu bilinmiyorsa varsayma.'},
     });
     if(error)throw error;
     if(data?.error)throw new Error(String(data.error));
     const ids=new Set(rows.map(row=>row.id));
     const looks=(Array.isArray(data?.outfits)?data.outfits:[])
      .filter((look:any)=>typeof look?.name==='string'&&typeof look?.description==='string'&&Array.isArray(look.item_ids)&&look.item_ids.length>=2&&look.item_ids.every((id:unknown)=>typeof id==='string'&&ids.has(id)))
      .slice(0,3) as SuggestedLook[];
     if(!looks.length){setRecommendationError(localize("Bu etkinliğe uygun kombin oluşturulamadı. Gardırop parçalarını kontrol edip tekrar deneyebilirsin.", "Could not create an outfit for this event. Check your wardrobe and try again."));return;}
     setSuggestions(looks);
     const paths=new Set(looks.flatMap(look=>look.item_ids));
     const needed=rows.filter(row=>paths.has(row.id)&&row.image_path);
     void Promise.all(needed.map(async row=>{
       try{
         const {data:photo}=await supabase.storage.from('wardrobe').createSignedUrl(row.image_path!,3600);
         return {id:row.id,url:photo?.signedUrl||null};
       }catch{return {id:row.id,url:null};}
     })).then(pictures=>{
       setWardrobe(current=>current.map(item=>({...item,imageUrl:pictures.find(p=>p.id===item.id)?.url||item.imageUrl})));
     });
   }catch(error){setRecommendationError(error instanceof Error?error.message:localize("Kombin önerileri alınamadı.", "Could not get outfit suggestions."));}
   finally{setGenerating(false);}
 };
 const attachSuggestion=async(look:SuggestedLook,index:number)=>{
   if(savingLook!==null)return;
   setSavingLook(index);setRecommendationError('');
   try{
     const {data:newOutfit,error}=await supabase.from('wardrobe_outfits').insert({
       user_id:userId,name:look.name.slice(0,100),item_ids:look.item_ids,
     }).select('id,name').single();
     if(error||!newOutfit)throw error||new Error('Kombin kaydedilemedi.');
     setOutfits(current=>[{id:newOutfit.id,name:newOutfit.name},...current]);
     if(adding){
       setOutfitId(newOutfit.id);
       setFeedback(localize("Kombin gardırobuna kaydedildi ve etkinlik için seçildi. Etkinliği Kaydet butonuna bas.", "Outfit saved to your wardrobe and selected for this event. Tap Save Event to finish."));
     }else{
       const chosen=events.find(e=>e.id===recommendationTargetId);
       if(chosen){
         const next=events.map(e=>e.id===chosen.id?{...e,outfitId:newOutfit.id}:e);
         await persist(next);
       }else{
         setRecommendationError(localize("Kombin gardırobuna kaydedildi ancak etkinlik bulunamadı; etkinlik içinden tekrar seçebilirsin.", "The outfit was saved to your wardrobe. Open the event to select it again."));
       }
     }
     setSuggestions([]);
   }catch(error){setRecommendationError(error instanceof Error?error.message:localize("Kombin etkinliğe bağlanamadı.", "Could not link the outfit to the event."));}
   finally{setSavingLook(null);}
 };
 const suggestionPanel=()=>suggestions.length?<View style={s.suggestionPanel}>
   <Text style={s.suggestionTitle}>{localize("Etkinliğine Özel Kombinler", "Outfits for Your Event")}</Text>
   <Text style={s.muted}>{localize("PRİZMA AI bunları gardırobundaki parçalardan önerdi. Beğendiğin kombini etkinliğine ekleyebilirsin.", "PRİZMA AI suggested these looks using your wardrobe. Add your favorite outfit to the event.")}</Text>
   {suggestions.map((look,index)=><View key={index} style={s.suggestionCard}>
      <View style={s.suggestionPhotos}>{look.item_ids.slice(0,4).map(id=>{
       const piece=wardrobe.find(row=>row.id===id);
       return <View key={id} style={s.suggestionPiece}>{piece?.imageUrl?<Image style={s.suggestionImage} source={{uri:piece.imageUrl}} resizeMode="contain"/>:<Text style={s.suggestionFallback} numberOfLines={2}>{piece?.name||'Parça'}</Text>}</View>;
      })}</View>
      <Text style={s.suggestionName}>{look.name}</Text>
      <Text style={s.muted}>{look.description}</Text>
      <TouchableOpacity style={s.suggestionButton} disabled={savingLook!==null} onPress={()=>{void attachSuggestion(look,index);}}>
       <Text style={s.suggestionButtonText}>{savingLook===index?localize("Ekleniyor…", "Adding…"):localize("Bu Kombini Etkinliğe Ekle", "Add This Outfit to Event")}</Text>
      </TouchableOpacity>
    </View>)}
  </View>:null;
 const changeMonth=(direction:number)=>{
  const next=new Date(month.getFullYear(),month.getMonth()+direction,1);
  setMonth(next);setSelected(dateKey(next));reset();
 };
 return <View style={s.page}>
   <TouchableOpacity onPress={onBack} style={s.back}><Text style={s.backText}>{localize("‹ Geri", "‹ Back")}</Text></TouchableOpacity>
   <Text style={s.title}>{localize("Takvimim", "My Calendar")}</Text>
   <Text style={s.subtitle}>{localize("Planların, etkinliklerin ve kombinlerin bir arada.", "Your plans, events and outfits in one place.")}</Text>
   <View style={s.monthHead}>
    <TouchableOpacity style={s.monthArrow} onPress={()=>changeMonth(-1)} accessibilityLabel={localize("Önceki ay", "Previous month")}><Text style={s.monthArrowText}>‹</Text></TouchableOpacity>
    <Text style={s.monthLabel}>{month.toLocaleDateString(localize('tr-TR','en-US'),{month:'long',year:'numeric'})}</Text>
    <TouchableOpacity style={s.monthArrow} onPress={()=>changeMonth(1)} accessibilityLabel="Sonraki ay"><Text style={s.monthArrowText}>›</Text></TouchableOpacity>
   </View>
   <View style={s.calendarBox}>
    <View style={s.weekRow}>{['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'].map(x=><Text key={x} style={s.weekName}>{localizeLabel(x)}</Text>)}</View>
    <View style={s.days}>{dates.map(({date,key:day,inMonth})=>{
     const count=events.filter(e=>e.date===day).length;
     return <TouchableOpacity key={day} accessibilityRole="button" accessibilityLabel={day+' '+count+' etkinlik'} style={[s.day,selected===day&&s.dayActive]} onPress={()=>{setSelected(day);setMonth(new Date(date.getFullYear(),date.getMonth(),1));reset();}}>
      <Text style={[s.dayText,!inMonth&&s.dayOutside,selected===day&&s.dayTextActive]}>{date.getDate()}</Text>
      <View style={s.dots}>{events.filter(e=>e.date===day).slice(0,3).map(e=><View key={e.id} style={[s.dot,{backgroundColor:selected===day?'#FFFFFF':categoryColors[e.category]||PURPLE}]}/>)}</View>
     </TouchableOpacity>;
    })}</View>
   </View>
   <View style={s.agendaHeading}>
    <View style={{flex:1}}><Text style={s.dateTitle}>{new Date(selected+'T12:00:00').toLocaleDateString(localize('tr-TR','en-US'),{day:'numeric',month:'long',weekday:'long'})}</Text>
     <Text style={s.muted}>{selectedEvents.length?selectedEvents.length + ' ' + localize('etkinlik', selectedEvents.length === 1 ? 'event' : 'events'):localize("Bu gün için etkinlik yok", "No events for this day")}</Text></View>
    <TouchableOpacity style={s.addButton} onPress={startAdd}><Text style={s.addText}>{localize("+ Etkinlik", "+ Event")}</Text></TouchableOpacity>
   </View>
   {busy&&<ActivityIndicator color={PURPLE} style={{margin:12}}/>}
   {!adding&&selectedEvents.map(event=><View key={event.id}><TouchableOpacity style={s.eventCard} onPress={()=>startEdit(event)} accessibilityRole="button">
    <View style={[s.eventColor,{backgroundColor:categoryColors[event.category]||PURPLE}]}/>
    <View style={{flex:1}}><Text style={s.eventTime}>{event.time||localize("Tüm gün", "All day")} · {localizeLabel(event.category)}</Text><Text style={s.eventName}>{event.title}</Text>
      {!!event.notes&&<Text style={s.muted} numberOfLines={2}>{event.notes}</Text>}
      {!!event.outfitId&&<Text style={s.outfitName}>{localize("Kombin:", "Outfit:")} {outfits.find(o=>o.id===event.outfitId)?.name||localize("Seçili kombin", "Selected outfit")}</Text>}
    </View><Text style={s.editArrow}>›</Text>
   </TouchableOpacity><TouchableOpacity disabled={generating} style={s.eventSuggestionLink} onPress={()=>{startEdit(event);void recommend(event);}}><Text style={s.eventSuggestionText}>{localize("PRİZMA AI ile bu etkinlik için kombin öner ›", "Suggest an outfit for this event ›")}</Text></TouchableOpacity></View>)}
   {adding&&<View style={s.form}>
    <Text style={s.formTitle}>{editing?localize("Etkinliği Düzenle", "Edit Event"):localize("Yeni Etkinlik", "New Event")}</Text>
    <Text style={s.fieldLabel}>{localize("Etkinlik adı", "Event name")}</Text>
    <TextInput style={s.input} placeholder={localize("Örn. Akşam yemeği", "E.g. dinner")} placeholderTextColor={MUTED} value={title} onChangeText={setTitle} maxLength={90}/>
    <Text style={s.fieldLabel}>{localize("Saat (isteğe bağlı)", "Time (optional)")}</Text>
    <TextInput style={s.input} placeholder="18:30" placeholderTextColor={MUTED} keyboardType="numbers-and-punctuation" value={time} onChangeText={setTime} maxLength={5}/>
    <Text style={s.fieldLabel}>{localize("Kategori", "Category")}</Text>
    <View style={s.chips}>{categories.map(c=><TouchableOpacity key={c} style={[s.chip,category===c&&s.chipActive]} onPress={()=>setCategory(c)}><Text style={[s.chipText,category===c&&s.chipTextActive]}>{localizeLabel(c)}</Text></TouchableOpacity>)}</View>
    <Text style={s.fieldLabel}>{localize("Not (isteğe bağlı)", "Note (optional)")}</Text><TextInput style={[s.input,s.notes]} placeholder={localize("Küçük bir hatırlatma...", "A quick reminder...")} value={notes} onChangeText={setNotes} multiline maxLength={350}/>
    <Text style={s.fieldLabel}>{localize("Etkinlik kombini (isteğe bağlı)", "Event outfit (optional)")}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
      <TouchableOpacity style={[s.chip,!outfitId&&s.chipActive]} onPress={()=>setOutfitId(null)}><Text style={[s.chipText,!outfitId&&s.chipTextActive]}>{localize("Seçilmedi", "Not selected")}</Text></TouchableOpacity>
      {outfits.map(o=><TouchableOpacity key={o.id} style={[s.chip,outfitId===o.id&&s.chipActive]} onPress={()=>setOutfitId(o.id)}><Text style={[s.chipText,outfitId===o.id&&s.chipTextActive]}>{o.name}</Text></TouchableOpacity>)}
    </ScrollView>
    <TouchableOpacity style={s.recommendButton} disabled={generating||busy} onPress={()=>{void recommend();}}><Text style={s.recommendText}>{generating?localize("Kombinlerin hazırlanıyor…", "Preparing outfits…"):localize("PRİZMA AI ile Etkinliğime Kombin Öner", "Suggest an Outfit with PRİZMA AI")}</Text></TouchableOpacity>
    {!!recommendationError&&<Text style={s.feedback}>{recommendationError}</Text>}
    {suggestionPanel()}
    {!!onOpenStudio&&<TouchableOpacity onPress={onOpenStudio}><Text style={s.outfitName}>{localize("Stil ve Kombin Araçlarını Aç ›", "Open Style and Outfit Tools ›")}</Text></TouchableOpacity>}
    {!!feedback&&<Text style={s.feedback}>{feedback}</Text>}
    <TouchableOpacity style={s.primary} disabled={busy} onPress={()=>{void save();}}><Text style={s.primaryText}>{busy?localize("Kaydediliyor…", "Saving…"):localize("Etkinliği Kaydet", "Save Event")}</Text></TouchableOpacity>
    <View style={s.formFoot}>{!!editing&&<TouchableOpacity disabled={busy} onPress={()=>{void remove(editing);}}><Text style={s.deleteText}>{localize("Etkinliği Sil", "Delete Event")}</Text></TouchableOpacity>}
    <TouchableOpacity onPress={reset}><Text style={s.cancelText}>{localize("Vazgeç", "Cancel")}</Text></TouchableOpacity></View>
   </View>}
   {!adding&&!!recommendationError&&<Text style={s.feedback}>{recommendationError}</Text>}
   {!adding&&suggestionPanel()}
   {!adding&&selectedEvents.length===0&&!busy&&<View style={s.empty}><Text style={s.emptyText}>{localize("Bugün için henüz planın yok. Bir etkinlik ekleyebilirsin.", "You have no plans for today yet. You can add an event.")}</Text></View>}
   <Text style={s.footer}>{localize("Etkinlikler bu cihazda hesabına özel saklanır. Farklı bir cihaza otomatik aktarılmaz.", "Events are stored on this device for your account and do not transfer automatically to other devices.")}</Text>
 </View>;
}
const s=StyleSheet.create({
 recommendButton:{borderWidth:1,borderColor:PURPLE,borderRadius:13,minHeight:52,justifyContent:'center',alignItems:'center',marginTop:7,backgroundColor:'#FFFFFF'},recommendText:{fontSize:13,color:PURPLE,fontWeight:'800'},eventSuggestionLink:{paddingHorizontal:12,paddingVertical:11,marginTop:-3,marginBottom:10,alignItems:'flex-end'},eventSuggestionText:{color:PURPLE,fontSize:12,fontWeight:'700'},
 suggestionPanel:{paddingVertical:10,gap:10},suggestionTitle:{fontSize:17,color:INK,fontWeight:'800'},suggestionCard:{borderWidth:1,borderColor:BORDER,borderRadius:15,padding:12,backgroundColor:'#FFFFFF',gap:8},suggestionPhotos:{height:150,width:'100%',flexDirection:'row',gap:6},suggestionPiece:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#FCFBFD',borderRadius:11},suggestionImage:{width:'100%',height:'100%'},suggestionFallback:{fontSize:10,color:MUTED,textAlign:'center',padding:6},suggestionName:{fontSize:15,color:INK,fontWeight:'700'},suggestionButton:{backgroundColor:PURPLE,borderRadius:12,minHeight:44,alignItems:'center',justifyContent:'center'},suggestionButtonText:{color:'#FFFFFF',fontSize:12,fontWeight:'700'},

 page:{paddingBottom:45,backgroundColor:'#FFFFFF',gap:9},back:{minHeight:38,justifyContent:'center'},backText:{fontSize:13,color:PURPLE,fontWeight:'700'},
 title:{fontSize:25,color:INK,fontWeight:'800'},subtitle:{fontSize:12,color:MUTED,marginBottom:10},
 monthHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},monthLabel:{fontSize:19,fontWeight:'700',color:INK},
 monthArrow:{width:46,height:42,alignItems:'center',justifyContent:'center'},monthArrowText:{fontSize:30,color:PURPLE},
 calendarBox:{borderWidth:1,borderColor:BORDER,borderRadius:18,padding:8,backgroundColor:'#FFFFFF'},weekRow:{flexDirection:'row'},
 weekName:{width:'14.285%',textAlign:'center',color:MUTED,fontSize:11,paddingVertical:8,fontWeight:'600'},
 days:{flexDirection:'row',flexWrap:'wrap'},day:{width:'14.285%',height:53,alignItems:'center',justifyContent:'center',borderRadius:14},
 dayActive:{backgroundColor:PURPLE},dayText:{fontSize:14,color:INK,fontWeight:'600'},dayOutside:{color:'#B8B3BB'},dayTextActive:{color:'#FFFFFF'},
 dots:{height:7,flexDirection:'row',gap:3,marginTop:4},dot:{width:5,height:5,borderRadius:3},
 agendaHeading:{flexDirection:'row',alignItems:'center',gap:10,marginTop:21,marginBottom:7},dateTitle:{fontSize:17,fontWeight:'800',color:INK},muted:{fontSize:12,color:MUTED,marginTop:4,lineHeight:18},
 addButton:{backgroundColor:PURPLE,borderRadius:12,paddingHorizontal:15,minHeight:42,justifyContent:'center'},addText:{color:'#FFFFFF',fontWeight:'700',fontSize:13},
 eventCard:{flexDirection:'row',gap:12,borderWidth:1,borderColor:BORDER,borderRadius:15,padding:12,alignItems:'center',backgroundColor:'#FFFFFF',minHeight:74},
 eventColor:{width:5,borderRadius:4,alignSelf:'stretch'},eventTime:{fontSize:11,color:PURPLE,fontWeight:'700'},eventName:{fontSize:15,fontWeight:'700',color:INK,marginVertical:4},editArrow:{fontSize:23,color:PURPLE},
 outfitName:{fontSize:12,color:PURPLE,marginTop:6,fontWeight:'600'},form:{borderWidth:1,borderColor:BORDER,borderRadius:18,padding:15,gap:10,marginTop:9},
 formTitle:{fontSize:19,fontWeight:'800',color:INK},fieldLabel:{fontSize:12,fontWeight:'700',color:INK,marginTop:5},
 input:{minHeight:46,borderWidth:1,borderColor:BORDER,borderRadius:12,paddingHorizontal:12,color:INK,fontSize:14},notes:{minHeight:76,textAlignVertical:'top',paddingTop:12},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:7,paddingBottom:3},chip:{borderWidth:1,borderColor:BORDER,borderRadius:18,paddingVertical:9,paddingHorizontal:12,backgroundColor:'#FFFFFF'},chipActive:{backgroundColor:PURPLE,borderColor:PURPLE},
 chipText:{fontSize:12,color:INK},chipTextActive:{color:'#FFFFFF',fontWeight:'700'},primary:{minHeight:48,borderRadius:12,backgroundColor:PURPLE,alignItems:'center',justifyContent:'center',marginTop:10},
 primaryText:{fontWeight:'700',color:'#FFFFFF',fontSize:14},formFoot:{flexDirection:'row',justifyContent:'space-between',padding:9},deleteText:{color:'#AC3458',fontWeight:'700',fontSize:13},
 cancelText:{color:MUTED,fontWeight:'700',fontSize:13},feedback:{color:'#B33F54',fontSize:12},empty:{alignItems:'center',justifyContent:'center',minHeight:90,borderWidth:1,borderColor:BORDER,borderRadius:15},emptyText:{color:MUTED,fontSize:12,textAlign:'center',padding:13},
 footer:{fontSize:10,color:MUTED,marginTop:18,lineHeight:16}
});
