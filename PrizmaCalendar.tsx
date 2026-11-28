import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {ActivityIndicator,ScrollView,StyleSheet,Text,TextInput,TouchableOpacity,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {supabase} from './supabase';

export type CalendarEvent={
 id:string;date:string;time:string;title:string;category:string;notes:string;outfitId:string|null;
};
type Outfit={id:string;name:string};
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
 const reset=()=>{setEditing(null);setAdding(false);setTitle('');setTime('');setNotes('');setCategory('Günlük');setOutfitId(null);setFeedback('');};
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
  if(!title.trim()){setFeedback('Etkinlik adını yaz.');return;}
  if(time.trim()&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time.trim())){setFeedback('Saat için SS:DD biçimini kullan (ör. 18:30).');return;}
  setBusy(true);
  try{
   const newEvent:CalendarEvent={id:editing||Date.now()+'-'+Math.random().toString(36).slice(2,8),date:selected,time:time.trim(),title:title.trim().slice(0,90),category,notes:notes.trim().slice(0,350),outfitId};
   const next=editing?events.map(e=>e.id===editing?newEvent:e):[...events,newEvent];
   await persist(next);reset();
  }catch{setFeedback('Etkinlik kaydedilemedi.');}finally{setBusy(false);}
 };
 const remove=async(id:string)=>{
  setBusy(true);try{await persist(events.filter(e=>e.id!==id));reset();}catch{setFeedback('Etkinlik silinemedi.');}finally{setBusy(false);}
 };
 const changeMonth=(direction:number)=>{
  const next=new Date(month.getFullYear(),month.getMonth()+direction,1);
  setMonth(next);setSelected(dateKey(next));reset();
 };
 return <View style={s.page}>
   <TouchableOpacity onPress={onBack} style={s.back}><Text style={s.backText}>‹ Ana Sayfa</Text></TouchableOpacity>
   <Text style={s.title}>Takvimim</Text>
   <Text style={s.subtitle}>Planların, etkinliklerin ve kombinlerin bir arada.</Text>
   <View style={s.monthHead}>
    <TouchableOpacity style={s.monthArrow} onPress={()=>changeMonth(-1)} accessibilityLabel="Önceki ay"><Text style={s.monthArrowText}>‹</Text></TouchableOpacity>
    <Text style={s.monthLabel}>{month.toLocaleDateString('tr-TR',{month:'long',year:'numeric'})}</Text>
    <TouchableOpacity style={s.monthArrow} onPress={()=>changeMonth(1)} accessibilityLabel="Sonraki ay"><Text style={s.monthArrowText}>›</Text></TouchableOpacity>
   </View>
   <View style={s.calendarBox}>
    <View style={s.weekRow}>{['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'].map(x=><Text key={x} style={s.weekName}>{x}</Text>)}</View>
    <View style={s.days}>{dates.map(({date,key:day,inMonth})=>{
     const count=events.filter(e=>e.date===day).length;
     return <TouchableOpacity key={day} accessibilityRole="button" accessibilityLabel={day+' '+count+' etkinlik'} style={[s.day,selected===day&&s.dayActive]} onPress={()=>{setSelected(day);setMonth(new Date(date.getFullYear(),date.getMonth(),1));reset();}}>
      <Text style={[s.dayText,!inMonth&&s.dayOutside,selected===day&&s.dayTextActive]}>{date.getDate()}</Text>
      <View style={s.dots}>{events.filter(e=>e.date===day).slice(0,3).map(e=><View key={e.id} style={[s.dot,{backgroundColor:selected===day?'#FFFFFF':categoryColors[e.category]||PURPLE}]}/>)}</View>
     </TouchableOpacity>;
    })}</View>
   </View>
   <View style={s.agendaHeading}>
    <View style={{flex:1}}><Text style={s.dateTitle}>{new Date(selected+'T12:00:00').toLocaleDateString('tr-TR',{day:'numeric',month:'long',weekday:'long'})}</Text>
     <Text style={s.muted}>{selectedEvents.length?selectedEvents.length+' etkinlik':'Bu gün için etkinlik yok'}</Text></View>
    <TouchableOpacity style={s.addButton} onPress={startAdd}><Text style={s.addText}>+ Etkinlik</Text></TouchableOpacity>
   </View>
   {busy&&<ActivityIndicator color={PURPLE} style={{margin:12}}/>}
   {!adding&&selectedEvents.map(event=><TouchableOpacity key={event.id} style={s.eventCard} onPress={()=>startEdit(event)} accessibilityRole="button">
    <View style={[s.eventColor,{backgroundColor:categoryColors[event.category]||PURPLE}]}/>
    <View style={{flex:1}}><Text style={s.eventTime}>{event.time||'Tüm gün'} · {event.category}</Text><Text style={s.eventName}>{event.title}</Text>
      {!!event.notes&&<Text style={s.muted} numberOfLines={2}>{event.notes}</Text>}
      {!!event.outfitId&&<Text style={s.outfitName}>Kombin: {outfits.find(o=>o.id===event.outfitId)?.name||'Seçili kombin'}</Text>}
    </View><Text style={s.editArrow}>›</Text>
   </TouchableOpacity>)}
   {adding&&<View style={s.form}>
    <Text style={s.formTitle}>{editing?'Etkinliği Düzenle':'Yeni Etkinlik'}</Text>
    <Text style={s.fieldLabel}>Etkinlik adı</Text>
    <TextInput style={s.input} placeholder="Örn. Akşam yemeği" placeholderTextColor={MUTED} value={title} onChangeText={setTitle} maxLength={90}/>
    <Text style={s.fieldLabel}>Saat (isteğe bağlı)</Text>
    <TextInput style={s.input} placeholder="18:30" placeholderTextColor={MUTED} keyboardType="numbers-and-punctuation" value={time} onChangeText={setTime} maxLength={5}/>
    <Text style={s.fieldLabel}>Kategori</Text>
    <View style={s.chips}>{categories.map(c=><TouchableOpacity key={c} style={[s.chip,category===c&&s.chipActive]} onPress={()=>setCategory(c)}><Text style={[s.chipText,category===c&&s.chipTextActive]}>{c}</Text></TouchableOpacity>)}</View>
    <Text style={s.fieldLabel}>Not (isteğe bağlı)</Text><TextInput style={[s.input,s.notes]} placeholder="Küçük bir hatırlatma..." value={notes} onChangeText={setNotes} multiline maxLength={350}/>
    <Text style={s.fieldLabel}>Etkinlik kombini (isteğe bağlı)</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
      <TouchableOpacity style={[s.chip,!outfitId&&s.chipActive]} onPress={()=>setOutfitId(null)}><Text style={[s.chipText,!outfitId&&s.chipTextActive]}>Seçilmedi</Text></TouchableOpacity>
      {outfits.map(o=><TouchableOpacity key={o.id} style={[s.chip,outfitId===o.id&&s.chipActive]} onPress={()=>setOutfitId(o.id)}><Text style={[s.chipText,outfitId===o.id&&s.chipTextActive]}>{o.name}</Text></TouchableOpacity>)}
    </ScrollView>
    {!!onOpenStudio&&<TouchableOpacity onPress={onOpenStudio}><Text style={s.outfitName}>Kombin Editörüne Git ›</Text></TouchableOpacity>}
    {!!feedback&&<Text style={s.feedback}>{feedback}</Text>}
    <TouchableOpacity style={s.primary} disabled={busy} onPress={()=>{void save();}}><Text style={s.primaryText}>{busy?'Kaydediliyor…':'Etkinliği Kaydet'}</Text></TouchableOpacity>
    <View style={s.formFoot}>{!!editing&&<TouchableOpacity disabled={busy} onPress={()=>{void remove(editing);}}><Text style={s.deleteText}>Etkinliği Sil</Text></TouchableOpacity>}
    <TouchableOpacity onPress={reset}><Text style={s.cancelText}>Vazgeç</Text></TouchableOpacity></View>
   </View>}
   {!adding&&selectedEvents.length===0&&!busy&&<View style={s.empty}><Text style={s.emptyText}>Bugün için henüz planın yok. Bir etkinlik ekleyebilirsin.</Text></View>}
   <Text style={s.footer}>Etkinlikler bu cihazda hesabına özel saklanır. Farklı bir cihaza otomatik aktarılmaz.</Text>
 </View>;
}
const s=StyleSheet.create({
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
