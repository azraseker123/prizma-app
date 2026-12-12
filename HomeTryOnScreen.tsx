import { getLanguage, localize, localizeLabel } from './language';
import PrizmaLineIcon from './PrizmaLineIcon';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from './supabase';
import { chooseTryOnPhoto, readTryOnPhoto, validateTryOnImage, prepareTryOnPhoto, type TryOnPhoto } from './TryOnPhotoStore';
import PrizmaNotice, { type NoticeType } from './PrizmaNotice';

type WardrobeChoice={id:string;name:string;category:string;image_path:string;imageUrl:string|null};
type Props={userId:string;onBack:()=>void;onManagePhoto:()=>void;recoveredCameraUri?:string|null;onRecoveredCameraHandled?:()=>void};

export default function HomeTryOnScreen({userId,onBack,onManagePhoto,recoveredCameraUri,onRecoveredCameraHandled}:Props){
 const [section,setSection]=useState<'deneme'|'galeri'>('deneme');
 const [showConsent,setShowConsent]=useState(false);
 const [person,setPerson]=useState<{path:string;url:string}|null>(null);
 const [garment,setGarment]=useState<{name:string;uri:string;source:'camera'|'gallery'|'wardrobe';itemId?:string;itemIds?:string[];base64?:string}|null>(null);
 const [outfits,setOutfits]=useState<{id:string;name:string;item_ids:string[]}[]>([]);
 const [pickerTab,setPickerTab]=useState<'items'|'outfits'>('items');
 const [outfitFilter,setOutfitFilter]=useState<string[]|null>(null);
 const [selectedIds,setSelectedIds]=useState<string[]>([]);
 const [wardrobe,setWardrobe]=useState<WardrobeChoice[]>([]);
 const [loading,setLoading]=useState(true);
 const [loadingWardrobe,setLoadingWardrobe]=useState(false);
 const [showWardrobe,setShowWardrobe]=useState(false);
 const [busy,setBusy]=useState(false);
 const [consent,setConsent]=useState(false);
 const [pendingGarment,setPendingGarment]=useState<TryOnPhoto|null>(null);
 const [premium,setPremium]=useState<{active:boolean;remaining:number;monthlyLimit:number;testAccess:boolean;providerReady:boolean}|null>(null);
 const [tryOnConsent,setTryOnConsent]=useState(false);
 const [ownsPhoto,setOwnsPhoto]=useState(false);
 const [pollCycle,setPollCycle]=useState(0);
 const [tryOnJob,setTryOnJob]=useState<string|null>(null);
 const [tryOnStatus,setTryOnStatus]=useState<'idle'|'starting'|'processing'|'completed'|'failed'>('idle');
 const [resultUrl,setResultUrl]=useState<string|null>(null);
 const [myLooks,setMyLooks]=useState<Array<{id:string;createdAt:string;url:string}>>([]);
 const [looksLoading,setLooksLoading]=useState(false);
 const [usageItems,setUsageItems]=useState<Array<{id:string;reference:string;createdAt:string;updatedAt:string;status:string;creditUsed:boolean;resultDeleted:boolean}>>([]);
 const [historyLoading,setHistoryLoading]=useState(false);
 const [historyOpen,setHistoryOpen]=useState(false);
 const [supportIsAdmin,setSupportIsAdmin]=useState(false);
 const [supportOpen,setSupportOpen]=useState(false);
 const [supportRecords,setSupportRecords]=useState<Array<{id:string;userId:string;status:string;createdAt:string;updatedAt:string;providerJobExists:boolean;resultRetained:boolean;history:Array<{type:string;time:string;creditEffect:string;historicalSnapshot:boolean}>}>>([]);
 const [supportLoading,setSupportLoading]=useState(false);
 const [selectedLook,setSelectedLook]=useState<{id:string;createdAt:string;url:string}|null>(null);
 const [deleteTarget,setDeleteTarget]=useState<string|null>(null);
 const [deleting,setDeleting]=useState(false);
 const [notice,setNotice]=useState<{type:NoticeType;title:string;message:string}|null>(null);

 const reload=useCallback(async()=>{
  setLoading(true);
  try{setPerson(await readTryOnPhoto(userId));}
  catch(e){setNotice({type:'error',title:'Fotoğraf yüklenemedi',message:e instanceof Error?e.message:localize("Tekrar dene.", "Try again.")});}
  finally{setLoading(false);}
 },[userId]);
 useEffect(()=>{void reload();},[reload]);
 const loadMyLooks=useCallback(async()=>{
  setLooksLoading(true);
  try{
   const {data,error}=await supabase.functions.invoke('virtual-tryon',{body:{language:getLanguage(),action:'gallery'}});
   if(error||data?.error)throw new Error(data?.error||error?.message||'Denemelerin yüklenemedi.');
   setMyLooks(Array.isArray(data?.items)?data.items:[]);
  }catch(e){setNotice({type:'error',title:'Denemelerim açılamadı',message:e instanceof Error?e.message:localize("Tekrar deneyebilirsin.", "You can try again.")});}
  finally{setLooksLoading(false);}
 },[]);
 useEffect(()=>{void loadMyLooks();},[userId,loadMyLooks]);
 const loadUsageHistory=useCallback(async()=>{
  setHistoryLoading(true);
  try{
   const {data,error}=await supabase.functions.invoke('virtual-tryon',{body:{language:getLanguage(),action:'history'}});
   if(error||data?.error)throw new Error(data?.error||error?.message||'Geçmiş yüklenemedi.');
   setUsageItems(Array.isArray(data?.items)?data.items:[]);
   setSupportIsAdmin(data?.isSupportAdmin===true);
  }catch(e){setNotice({type:'error',title:'Kullanım geçmişi açılamadı',message:e instanceof Error?e.message:localize("Tekrar deneyebilirsin.", "You can try again.")});}
  finally{setHistoryLoading(false);}
 },[]);
 const loadSupportRecords=useCallback(async()=>{
  setSupportLoading(true);
  try{
   const {data,error}=await supabase.functions.invoke('virtual-tryon',{body:{language:getLanguage(),action:'admin-history'}});
   if(error||data?.error){
    const description=data?.error||error?.message||'Yönetici kayıtları yüklenemedi.';
    if(description.includes('yetkisi gerekli')){setSupportIsAdmin(false);return;}
    throw new Error(description);
   }
   setSupportIsAdmin(true);setSupportRecords(Array.isArray(data?.items)?data.items:[]);
  }catch(e){setNotice({type:'error',title:'Yönetici kayıtları açılamadı',message:e instanceof Error?e.message:localize("Tekrar deneyebilirsin.", "You can try again.")});}
  finally{setSupportLoading(false);}
 },[]);
 useEffect(()=>{void loadUsageHistory();},[userId,loadUsageHistory]);
 // Administrative access is checked server-side; UI doesn't grant any privileges.

 async function removeLook(){
  if(!deleteTarget||deleting)return;
  setDeleting(true);
  try{
   const {data,error}=await supabase.functions.invoke('virtual-tryon',{body:{language:getLanguage(),action:'delete',jobId:deleteTarget}});
   if(error||data?.error||data?.deleted!==true)throw new Error(data?.error||error?.message||'Silinemedi.');
   if(tryOnJob===deleteTarget)setResultUrl(null);
   setMyLooks(list=>list.filter(x=>x.id!==deleteTarget));
   setSelectedLook(v=>v?.id===deleteTarget?null:v);
   setDeleteTarget(null);
   setNotice({type:'success',title:'Deneme silindi',message:'Görselin koleksiyonundan kaldırıldı.'});
   void loadUsageHistory();
  }catch(e){setNotice({type:'error',title:'Deneme silinemedi',message:e instanceof Error?e.message:localize("Tekrar dene.", "Try again.")});}
  finally{setDeleting(false);}
 }
 const refreshTryOnAccess=useCallback(async()=>{
   const {data,error}=await supabase.functions.invoke('virtual-tryon',{body:{language:getLanguage(),action:'eligibility'}});
   if(error||data?.error){setNotice({type:'error',title:'Sanal deneme doğrulanamadı',message:data?.error||error?.message||'Tekrar deneyebilirsin.'});return;}
   setPremium({active:data.active===true,remaining:typeof data.remaining==='number'?data.remaining:0,monthlyLimit:typeof data.monthlyLimit==='number'?data.monthlyLimit:15,testAccess:data.testAccess===true,providerReady:data.providerReady===true});
 },[]);
 useEffect(()=>{void refreshTryOnAccess();},[userId,refreshTryOnAccess]);
 useEffect(()=>{
  if(!tryOnJob||tryOnStatus!=='processing')return;
  let active=true;
  let attempts=0;
  let timer: ReturnType<typeof setTimeout>;
  const poll=async()=>{
   attempts++;
   try {
    const {data,error}=await supabase.functions.invoke('virtual-tryon',{body:{language:getLanguage(),action:'status',jobId:tryOnJob}});
    if(!active)return;
    if(!error && data?.status==='completed' && typeof data.url==='string'){
     setResultUrl(data.url);
     setTryOnStatus('completed');
     void loadMyLooks();
     void loadUsageHistory();
     void refreshTryOnAccess();
     return;
    }
    if(!error && data?.status==='failed'){
     setTryOnStatus('failed');
     setNotice({type:'info',title:localize('Seçimlerin hazır','Your selections are ready'),
      message:localize('Fotoğrafın ve parçaların duruyor. Yeniden deneyebilirsin.','Your photo and selected items are still here. You can try again.')});
     void refreshTryOnAccess();
     return;
    }
   } catch {
    // Keep the current job for the next status check.
   }
   if(!active)return;
   if(attempts<45)timer=setTimeout(()=>void poll(),4000);
   else setNotice({type:'info',title:localize('Sonuç henüz hazır değil','Your result is still pending'),
    message:localize('Aynı denemenin sonucunu yeniden kontrol edebilirsin.','You can check the same try-on again.')});
  };
  void poll();
  return()=>{active=false;clearTimeout(timer);};
 },[tryOnJob,tryOnStatus,pollCycle,loadMyLooks,loadUsageHistory,refreshTryOnAccess]);
 useEffect(()=>{
  if(!recoveredCameraUri)return;
  let cancelled=false;
  prepareTryOnPhoto(recoveredCameraUri).then(photo=>{if(!cancelled){setPendingGarment(photo);setNotice({type:'info',title:'Kamera fotoğrafın geri alındı',message:'Çektiğin fotoğraf hazır. AI kontrol iznini açıp Fotoğrafı Kontrol Et seçeneğine basabilirsin.'});}})
  .catch(e=>{if(!cancelled)setNotice({type:'error',title:'Kamera fotoğrafı açılamadı',message:e instanceof Error?e.message:localize("Galeriden seçebilirsin.", "You can choose a photo from your gallery.")});})
  .finally(()=>{if(!cancelled)onRecoveredCameraHandled?.();});
  return()=>{cancelled=true};
 },[recoveredCameraUri]);

 async function loadWardrobe(){
  setSelectedIds(garment?.itemIds ?? (garment?.itemId ? [garment.itemId] : []));
  setPickerTab('items');
  setOutfitFilter(null);
  setShowWardrobe(true);
  setLoadingWardrobe(true);
  try{
   const {data,error}=await supabase.from('wardrobe_items').select('id,name,category,image_path')
     .eq('user_id',userId).order('created_at',{ascending:false});
   if(error)throw error;
   const rows=(data||[]) as Omit<WardrobeChoice,'imageUrl'>[];
   const out=await Promise.all(rows.map(async row=>{
    const {data:image,error:imgErr}=await supabase.storage.from('wardrobe').createSignedUrl(row.image_path,3600);
    return {...row,imageUrl:imgErr?null:(image?.signedUrl||null)};
   }));
   setWardrobe(out);
   const {data: saved} = await supabase.from('wardrobe_outfits').select('id,name,item_ids')
     .eq('user_id',userId).order('created_at',{ascending:false});
   setOutfits(saved ?? []);
  }catch(e){setNotice({type:'error',title:'Gardırop açılamadı',message:e instanceof Error?e.message:localize("Tekrar deneyebilirsin.", "You can try again.")});}
  finally{setLoadingWardrobe(false);}
 }

 async function chooseGarment(camera:boolean){
  if(busy)return;
  if(!consent){setNotice({type:'info',title:'AI kontrol izni',message:'Fotoğrafın uygunluğunu doğrulayabilmemiz için aşağıdaki AI görsel kontrolü iznini açmalısın.'});return;}
  setBusy(true);
  try{
   const picked=await chooseTryOnPhoto(camera);
   if(!picked)return;
   setPendingGarment(picked);
   await validateTryOnImage(picked,'garment');
   setGarment({uri:picked.uri,base64:picked.base64,name:camera?localize("Yeni çektiğim kıyafet", "Garment photographed now"):localize("Galeriden seçtiğim kıyafet", "Garment from my gallery"),source:camera?'camera':'gallery'});
   setPendingGarment(null);
   setShowWardrobe(false);
  }catch(e){setNotice({type:'error',title:'Fotoğraf işlenemedi',message:e instanceof Error?e.message:localize("Lütfen yeniden dene.", "Please try again.")});}
  finally{setBusy(false);}
 }

 async function verifyRecoveredPhoto(){
  if(!pendingGarment||busy)return;
  if(!consent){setNotice({type:'info',title:'AI kontrol izni',message:'Fotoğraf kontrolü için izin vermelisin.'});return;}
  setBusy(true);
  try{await validateTryOnImage(pendingGarment,'garment');setGarment({uri:pendingGarment.uri,base64:pendingGarment.base64,name:'Çektiğim kıyafet',source:'camera'});setPendingGarment(null);}
  catch(e){setNotice({type:'error',title:'Fotoğraf kontrolü tamamlanamadı',message:e instanceof Error?e.message:localize("Aynı fotoğrafı yeniden deneyebilirsin.", "You can try again with the same photo.")});}
  finally{setBusy(false);}
 }

 async function startTryOn(){
  if(!person||!garment||busy)return;
  if(!tryOnConsent||!ownsPhoto){setNotice({type:'info',title:'Onay gerekli',message:'Fotoğrafını sanal denemede kullanmak için izin kutularını işaretlemelisin.'});return;}
  if(!premium?.active||premium.remaining<=0){setNotice({type:'info',title:'Kullanım hakkı gerekli',message:'Sanal deneme için aktif Premium veya test erişimi gerekli.'});return;}
  if(!premium.providerReady){setNotice({type:'info',title:'AI bağlantısı eksik',message:'Sanal deneme API anahtarı henüz sunucuya tanımlanmadı.'});return;}
  setBusy(true);setTryOnStatus('starting');setResultUrl(null);
  try{
   const {data,error}=await supabase.functions.invoke('virtual-tryon',{body:{language:getLanguage(),action:'start',consent:true,ownsPersonPhoto:true,...(garment.itemIds ? {wardrobeItemIds:garment.itemIds} : garment.itemId ? {wardrobeItemId:garment.itemId} : {garmentBase64:garment.base64})}});
   if(error||data?.error)throw new Error(data?.error||error?.message||'Sanal deneme başlatılamadı.');
   if(!data?.jobId)throw new Error('Sanal deneme işlem numarası alınamadı.');
   setTryOnJob(data.jobId);setTryOnStatus('processing');
  }catch(e){setTryOnStatus('failed');setNotice({type:'info',title:localize('Seçimlerin hazır','Your selections are ready'),message:localize('Fotoğrafın ve seçtiğin parçalar duruyor. Biraz sonra tekrar deneyebilirsin.','Your photo and selected items are still here. You can try again in a moment.')});}
  finally{setBusy(false);}
 }

 function applyWardrobe(ids:string[], outfitName?:string){
  const uniqueIds = [...new Set(ids)];
  const choices = uniqueIds.map(id => wardrobe.find(item => item.id === id));
  const first = choices[0];
  if (!first?.imageUrl || choices.some(item => !item?.imageUrl)) {
   setNotice({type:'error',title:localize('Fotoğraf bulunamadı','Photo unavailable'),
    message:localize('Seçilen parçaların fotoğraflarını kontrol et.','Check the photos of the selected garments.')});
   return;
  }
  setGarment({uri:first.imageUrl,name:outfitName ?? choices.map(item => item?.name).join(' · '),
    source:'wardrobe',itemIds:uniqueIds});
  setShowWardrobe(false);
 }

 return <View style={s.root}>
  <Modal visible={!!selectedLook} transparent animationType="fade" onRequestClose={()=>{if(!deleting){setDeleteTarget(null);setSelectedLook(null);}}}>
   <View style={s.lookModalOverlay}>
    {deleteTarget?
     <View style={s.confirmLookCard}>
      <Text style={s.resultTitle}>Bu denemeyi silelim mi?</Text>
      <Text style={s.small}>{localize("Oluşturulan görsel koleksiyonundan kaldırılır. Kullandığın sanal deneme hakkı geri yüklenmez.", "The generated image will be removed from your collection. The try-on credit will not be restored.")}</Text>
      <View style={s.confirmButtons}>
       <TouchableOpacity disabled={deleting} style={s.confirmCancel} onPress={()=>setDeleteTarget(null)}><Text style={s.confirmCancelText}>{localize("Vazgeç", "Cancel")}</Text></TouchableOpacity>
       <TouchableOpacity disabled={deleting} style={s.confirmDelete} onPress={()=>void removeLook()}><Text style={s.confirmDeleteText}>{deleting?'Siliniyor…':'Evet, sil'}</Text></TouchableOpacity>
      </View>
     </View>:
     <View style={s.lookModalCard}>
      <View style={s.cardHeading}><Text style={s.cardTitle}> Denemem</Text><TouchableOpacity onPress={()=>setSelectedLook(null)}><Text style={s.link}>Kapat ✕</Text></TouchableOpacity></View>
      {selectedLook&&<Image source={{uri:selectedLook.url}} resizeMode="contain" style={s.lookLarge}/>}
      <Text style={s.small}>{localize("AI ile oluşturulmuş bir görseldir.", "This image was generated using AI.")}</Text>
      <TouchableOpacity style={s.removeLookButton} onPress={()=>setDeleteTarget(selectedLook?.id||null)}><Text style={s.removeLookText}>Denemeyi sil</Text></TouchableOpacity>
     </View>}
   </View>
  </Modal>
  <PrizmaNotice visible={!!notice} type={notice?.type||'info'} title={notice?.title||''} message={notice?.message||''} onClose={()=>setNotice(null)}/>
  <ScrollView contentContainerStyle={s.content}>
   <TouchableOpacity onPress={onBack}><Text style={s.back}>{localize("‹ Ana sayfaya dön", "‹ Back to Home")}</Text></TouchableOpacity>
   <Text style={s.eyebrow}>{localize("PRİZMA / SANAL DENEME", "PRİZMA / VIRTUAL TRY-ON")}</Text>
   <Text style={s.title}>{localize("Sanal Deneme", "Virtual Try-On")}</Text>
   <Text style={s.description}>{localize("Bir kıyafeti seç, kendi fotoğrafında nasıl durduğunu gör.", "Select a garment to see how it looks in your photo.")}</Text>
   <View style={s.tryTabs}><TouchableOpacity accessibilityRole="tab" accessibilityState={{selected:section==='deneme'}} onPress={()=>setSection('deneme')} style={[s.tryTab,section==='deneme'&&s.tryTabActive]}><Text style={[s.tryTabLabel,section==='deneme'&&s.tryTabLabelActive]}>{localize("Üzerimde Dene", "Try It On")}</Text></TouchableOpacity><TouchableOpacity accessibilityRole="tab" accessibilityState={{selected:section==='galeri'}} onPress={()=>setSection('galeri')} style={[s.tryTab,section==='galeri'&&s.tryTabActive]}><Text style={[s.tryTabLabel,section==='galeri'&&s.tryTabLabelActive]}>{localize("Denemelerim", "My Try-Ons")}</Text></TouchableOpacity></View>
   {section==='deneme'&&<>
   <View style={s.stepRow}>
    <View style={[s.stepItem,person&&s.stepReady]}><Text style={s.stepNumber}>01</Text><Text style={s.stepName}>{localize("Fotoğrafım", "My Photo")}</Text></View>
    <View style={[s.stepItem,garment&&s.stepReady]}><Text style={s.stepNumber}>02</Text><Text style={s.stepName}>{localize("Kıyafet", "Garment")}</Text></View>
    <View style={[s.stepItem,tryOnStatus==='completed'&&s.stepReady]}><Text style={s.stepNumber}>03</Text><Text style={s.stepName}>{localize("Sonuç", "Result")}</Text></View>
   </View>
   <View style={s.card}>
    <View style={s.cardHeading}><Text style={s.cardTitle}>{localize("Fotoğrafım", "My Photo")}</Text><TouchableOpacity onPress={onManagePhoto}><Text style={s.link}>{localize("Değiştir ›", "Change ›")}</Text></TouchableOpacity></View>
    {loading?<ActivityIndicator color="#8050B5"/>:person?
     <Image source={{uri:person.url}} style={s.personPhoto} resizeMode="contain"/>:
     <TouchableOpacity style={s.emptyPerson} onPress={onManagePhoto}><Text style={s.emptyIcon}>◇</Text><Text style={s.emptyText}>{localize("Boydan fotoğrafını ekle →", "Add a full-body photo →")}</Text></TouchableOpacity>}
    <Text style={s.small}>{localize("Tek kişi, baştan ayağa göründüğün kıyafetli bir fotoğraf. AI uygunluk kontrolü yapılır.", "Use a clothed, full-body photo with one person. AI checks whether the photo is suitable.")}</Text>
    <TouchableOpacity style={s.textAction} onPress={onManagePhoto}><Text style={s.link}>{person?localize("Fotoğrafımı düzenle / Arka planı kaldır", "Edit My Photo / Remove Background"):localize("Fotoğrafımı yükle", "Upload my photo")}</Text></TouchableOpacity>
   </View>
   <View style={s.card}>
    <Text style={s.cardTitle}>{localize("Denemek istediğim kıyafet", "Garment to Try On")}</Text>
    {garment?<View style={s.chosen}><Image source={{uri:garment.uri}} style={s.garmentImage} resizeMode="contain"/><Text style={s.chosenName}>{garment.name}</Text></View>:
     <View style={s.emptyGarment}><Text style={s.emptyIcon}></Text><Text style={s.emptyText}>{localize("Henüz kıyafet seçilmedi", "No garment selected yet")}</Text></View>}
    {!garment&&<Text style={s.small}>{localize("Kıyafeti seçince izinler ve deneme başlatma adımı görüntülenecek.", "Select a garment to see the consent and try-on options.")}</Text>}
    <TouchableOpacity onPress={()=>setConsent(!consent)} style={s.consent}>
     <Text style={s.consentText}>{consent?'☑':'☐'}{localize("Yeni fotoğrafımı AI uygunluk kontrolüne göndermeyi kabul ediyorum.", "I agree to send my new photo for an AI suitability check.")}</Text>
    </TouchableOpacity>

    <View style={s.buttonRow}>
     <TouchableOpacity style={s.secondary} disabled={busy} onPress={()=>void chooseGarment(true)}><PrizmaLineIcon name="camera" size={18}/><Text style={s.secondaryText}>{localize("Fotoğraf çek", "Take Photo")}</Text></TouchableOpacity>
     <TouchableOpacity style={s.secondary} disabled={busy} onPress={()=>void chooseGarment(false)}><PrizmaLineIcon name="image" size={18}/><Text style={s.secondaryText}>{localize("Galeriden seç", "Choose from Gallery")}</Text></TouchableOpacity>
    </View>
    <TouchableOpacity style={s.wardrobeButton} disabled={busy} onPress={()=>void loadWardrobe()}><PrizmaLineIcon name="hanger" size={18}/><Text style={s.wardrobeText}>{localize("Gardırobumdan seç", "Select from My Wardrobe")}</Text></TouchableOpacity>
    {pendingGarment&&<View style={s.pendingCard}>
      <Image source={{uri:pendingGarment.uri}} style={s.pendingPhoto} resizeMode="contain"/>
      <Text style={s.small}>{localize("Fotoğrafın hazır ancak henüz doğrulanmadı; yeniden çekmen gerekmiyor.", "Your photo is ready but has not been verified yet. You do not need to retake it.")}</Text>
      <TouchableOpacity style={s.wardrobeButton} disabled={busy} onPress={()=>void verifyRecoveredPhoto()}><Text style={s.wardrobeText}>{localize("Fotoğrafı kontrol et", "Check photo")}</Text></TouchableOpacity>
    </View>}
    {busy&&<ActivityIndicator style={{marginTop:12}} color="#8050B5"/>}
    {showWardrobe&&<View style={s.wardrobeList}>
     <View style={s.cardHeading}><Text style={s.cardTitle}>{localize("Gardırobumdaki parçalar","Items in My Wardrobe")}</Text><TouchableOpacity onPress={()=>setShowWardrobe(false)}><Text style={s.link}>{localize("Kapat", "Close")}</Text></TouchableOpacity></View>
     <View style={s.buttonRow}>
       {(['items','outfits'] as const).map(tab=><TouchableOpacity key={tab} style={s.secondary}
         accessibilityRole="tab" accessibilityState={{selected:pickerTab===tab}} onPress={()=>setPickerTab(tab)}>
         <Text style={s.secondaryText}>{pickerTab===tab?'✓ ':''}{tab==='items'?localize('Parçalar','Items'):localize('Kayıtlı Kombinler','Saved Outfits')}</Text>
       </TouchableOpacity>)}
     </View>
     {loadingWardrobe ? <ActivityIndicator color="#8050B5"/> : pickerTab==='items' ? <>
       <TouchableOpacity style={s.wardrobeButton} disabled={!selectedIds.length}
         onPress={()=>applyWardrobe(selectedIds)}>
         <Text style={s.wardrobeText}>{localize('Seçilen Parçaları Kullan','Use Selected Items')} ({selectedIds.length}/3)</Text>
       </TouchableOpacity>
       {outfitFilter && <TouchableOpacity style={s.wardrobeButton} onPress={()=>setOutfitFilter(null)}><Text style={s.wardrobeText}>{localize("Tüm Gardırobu Göster","Show All Wardrobe Items")}</Text></TouchableOpacity>}
       {wardrobe.length ? wardrobe.filter(choice=>!outfitFilter||outfitFilter.includes(choice.id)).map(choice=><TouchableOpacity key={choice.id} style={s.wardrobeRow} accessibilityState={{selected:selectedIds.includes(choice.id)}}
        onPress={()=>setSelectedIds(ids=>ids.includes(choice.id) ? ids.filter(id=>id!==choice.id) : ids.length<3 ? [...ids,choice.id] : ids)}>
       {choice.imageUrl?<Image source={{uri:choice.imageUrl}} style={s.thumbnail}/>:<View style={s.thumbnail}/>}
       <View style={{flex:1}}><Text style={s.wardrobeName}>{choice.name}</Text><Text style={s.small}>{localizeLabel(choice.category)}</Text></View><Text style={s.link}>{selectedIds.includes(choice.id) ? '✓' : '+'}</Text>
      </TouchableOpacity>) : <Text style={s.small}>{localize('Gardırobunda kayıtlı parça yok.','Your wardrobe has no saved items.')}</Text>}
     </> : <>
       {!outfits.length && <Text style={s.small}>{localize('Kayıtlı kombin yok.','No saved outfits yet.')}</Text>}
       {outfits.filter(outfit=>Array.isArray(outfit.item_ids)&&outfit.item_ids.length>0)
         .map(outfit=><TouchableOpacity key={outfit.id} style={s.wardrobeRow}
           onPress={()=>{
             if(outfit.item_ids.length<=3)applyWardrobe(outfit.item_ids,outfit.name);
             else {
               setOutfitFilter(outfit.item_ids);
               setSelectedIds([]);
               setPickerTab('items');
               setNotice({type:'info',title:localize('En fazla 3 parça seç','Choose up to 3 items'),
                 message:outfit.item_ids.map(id=>wardrobe.find(item=>item.id===id)?.name).filter(Boolean).join(' · ')});
             }
           }}><View style={{flex:1,gap:8}}>
             <Text style={s.wardrobeName}>{outfit.name}</Text>
             <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
               {outfit.item_ids.map(id=> {
                 const url=wardrobe.find(item=>item.id===id)?.imageUrl;
                 return url ? <Image key={id} source={{uri:url}} style={s.thumbnail} resizeMode="contain"/> : null;
               })}
             </View>
           </View></TouchableOpacity>)}
     </>}
    </View>}
   </View>
   {person&&garment&&<View style={s.preview}>
    <Text style={s.cardTitle}>{localize("Denemeyi Başlat", "Start Try-On")}</Text>
    <View style={s.previewRow}>
     <View style={s.previewBox}>{person?<Image source={{uri:person.url}} style={s.previewImage} resizeMode="contain"/>:<Text style={s.small}>{localize("Benim fotoğrafım", "My photo")}</Text>}</View>
     <View style={s.previewBox}>{garment?<Image source={{uri:garment.uri}} style={s.previewImage} resizeMode="contain"/>:<Text style={s.small}>{localize("Kıyafet fotoğrafı", "Garment photo")}</Text>}</View>
    </View>
    {resultUrl?<View style={s.resultCard}><Text style={s.resultTitle}>{localize("Sanal denemen hazır", "Your try-on is ready")}</Text><Image source={{uri:resultUrl}} style={s.resultImage} resizeMode="contain"/><Text style={s.small}>{localize("Bu bir AI görselleştirmesidir; gerçek kalıp veya beden uyumunu garanti etmez.", "This is an AI visualization. It does not guarantee real-world sizing or fit.")}</Text></View>:null}
    {!showConsent&&<TouchableOpacity onPress={()=>setShowConsent(true)} style={s.wardrobeButton}><Text style={s.wardrobeText}>{localize("Fotoğraf izinlerini görüntüle ›", "Show photo permissions ›")}</Text></TouchableOpacity>}
    {showConsent&&<><TouchableOpacity onPress={()=>setOwnsPhoto(!ownsPhoto)} style={s.consent}><Text style={s.consentText}>{ownsPhoto?'☑':'☐'} {localize("Bu fotoğraf bana ait veya fotoğraftaki kişinin kullanım izni var.", "I own this photo or have permission from the person in it.")}</Text></TouchableOpacity>
    <TouchableOpacity onPress={()=>setTryOnConsent(!tryOnConsent)} style={s.consent}><Text style={s.consentText}>{tryOnConsent?'☑':'☐'} {localize("Fotoğraflarımın kıyafet denemesi için harici AI hizmetinde işlenmesini kabul ediyorum.", "I agree to let an external AI service process my photos for virtual try-on.")}</Text></TouchableOpacity>
    </>}
    <TouchableOpacity style={[s.primaryTryon,(!premium?.active||!premium.providerReady||premium.remaining<=0||!person||!garment||tryOnStatus==='starting'||tryOnStatus==='processing')&&s.disabledButton]} disabled={!person||!garment||!premium?.active||!premium.providerReady||premium.remaining<=0||busy||tryOnStatus==='starting'||tryOnStatus==='processing'} onPress={()=>void startTryOn()}><Text style={s.primaryTryonText}>{tryOnStatus==='starting'||tryOnStatus==='processing'?localize("Sanal denemen hazırlanıyor…", "Preparing your try-on…"):premium?.active?(premium.providerReady?localize("Üzerimde Dene", "Try It On"):localize(" AI bağlantısı hazırlanıyor", "Connecting to AI…")):localize("Sanal Deneme · Premium", "Virtual Try-On · Premium")}</Text></TouchableOpacity>
    {tryOnStatus==='processing'&&<ActivityIndicator style={{marginTop:12}} color="#8050B5"/>}
    <Text style={s.small}>{premium?.active
      ? `${premium.testAccess ? localize('Geliştirme testi','Test access') : 'Premium'} · ${localize('Kalan deneme','Try-ons remaining')}: ${premium.remaining} / ${premium.monthlyLimit}`
      : localize('Sanal deneme için Premium veya test erişimi gerekli.','Virtual try-on requires Premium or test access.')}</Text>
    {premium?.active && !premium.providerReady && <Text style={s.small}>{localize('Sanal deneme hizmeti henüz yapılandırılmadı.','The virtual try-on service is not configured yet.')}</Text>}
    <TouchableOpacity style={s.wardrobeButton} onPress={()=>void refreshTryOnAccess()}><Text style={s.wardrobeText}>{localize("↻ Erişimi yeniden kontrol et", "↻ Check access again")}</Text></TouchableOpacity>
    {tryOnJob&&tryOnStatus==='processing'&&<TouchableOpacity style={s.wardrobeButton} onPress={()=>setPollCycle(cycle=>cycle+1)}><Text style={s.wardrobeText}>{localize("↻ Sonucu yeniden kontrol et", "↻ Check result again")}</Text></TouchableOpacity>}
   </View>}
   </>}
   {section==='galeri'&&<View style={s.looksCard}>
    <View style={s.cardHeading}>
     <Text style={s.cardTitle}>{localize("Kullanım Geçmişim", "My Usage History")}</Text>
     <TouchableOpacity onPress={()=>{setHistoryOpen(!historyOpen);if(!historyOpen)void loadUsageHistory();}}><Text style={s.link}>{historyOpen?localize("Gizle", "Hide"):localize("Görüntüle ›", "View ›")}</Text></TouchableOpacity>
    </View>
    <Text style={s.small}>{localize("Her sanal denemenin işlem kaydını görebilirsin. Görseli silmek hakkını geri yüklemez.", "You can view the record for each try-on. Deleting an image does not restore your credit.")}</Text>
    {historyOpen&&<View>
     <TouchableOpacity onPress={()=>void loadUsageHistory()} disabled={historyLoading} style={s.wardrobeButton}><Text style={s.wardrobeText}>{localize("↻ Geçmişi yenile", "↻ Refresh History")}</Text></TouchableOpacity>
     {historyLoading?<ActivityIndicator color="#8050B5" style={{marginTop:12}}/>:usageItems.length===0?
      <Text style={s.small}>{localize("Henüz kullanım kaydı bulunmuyor.", "No usage records yet.")}</Text>:
      usageItems.map(x=><View key={x.id} style={s.usageRow}>
       <View style={{flex:1}}>
        <Text style={s.usageMain}>{new Date(x.createdAt).toLocaleString(localize('tr-TR','en-US'),{dateStyle:'medium',timeStyle:'short'})}</Text>
        <Text style={s.usageMeta}>{localize("İşlem", "Job")} #{x.reference} · {x.resultDeleted?localize("Görsel silindi", "Image deleted"):x.status==='completed'?localize("Tamamlandı", "Completed"):x.status==='failed'?localize("Başarısız", "Failed"):x.status==='submitted'||x.status==='processing'||x.status==='reserved'?localize("İşlem sürüyor", "In progress"):x.status}</Text>
       </View>
       <Text style={[s.usageCredit,x.creditUsed?s.usageCreditSpent:s.usageCreditReturned]}>{x.creditUsed?localize("1 hak", "1 credit"):localize("0 hak", "0 credits")}</Text>
      </View>)}
     <Text style={s.small}>{localize("Başarısız işlemlerde hak kullanılmaz. İşlemi başlatılan ve henüz sonuçlanmayan denemeler geçici olarak kullanım sınırına dahil edilir.", "Failed attempts do not use credits. Try-ons in progress temporarily count toward your usage limit.")}</Text>
    </View>}
   </View>}
   {section==='galeri'&&supportIsAdmin&&<View style={s.looksCard}>
    <View style={s.cardHeading}><Text style={s.cardTitle}>{localize("Yönetici İşlem Geçmişi", "Admin Activity History")}</Text>
     <TouchableOpacity onPress={()=>{setSupportOpen(!supportOpen);if(!supportOpen)void loadSupportRecords();}}><Text style={s.link}>{supportOpen?localize("Gizle", "Hide"):localize("Görüntüle ›", "View ›")}</Text></TouchableOpacity>
    </View>
    {supportOpen&&<View>
     <TouchableOpacity disabled={supportLoading} style={s.wardrobeButton} onPress={()=>void loadSupportRecords()}><Text style={s.wardrobeText}>{localize("↻ Kayıtları yenile", "↻ Refresh records")}</Text></TouchableOpacity>
     {supportLoading?<ActivityIndicator color="#8050B5"/>:
      supportRecords.map(x=><View key={x.id} style={s.usageRow}>
       <View style={{flex:1}}>
        <Text style={s.usageMain}>#{x.id.slice(0,8).toUpperCase()} · {x.status}</Text>
        <Text style={s.usageMeta}>Hesap: {x.userId.slice(0,8)}… · {new Date(x.createdAt).toLocaleString(localize('tr-TR','en-US'))}</Text>
        {x.history.map((h,i)=><Text key={i} style={s.usageMeta}>{new Date(h.time).toLocaleString(localize('tr-TR','en-US'))}: {h.historicalSnapshot?localize("Eski kaydın durumu", "Previous request status"):h.type} · {h.creditEffect==='released'?'Hak iade':h.creditEffect==='reserved'?localize("Hak ayrıldı", "Credit reserved"):'Hak korundu'}</Text>)}
       </View>
      </View>)}
    </View>}
   </View>}
   {section==='galeri'&&<View style={s.looksCard}>
    <View style={s.cardHeading}><Text style={s.cardTitle}>{localize("Denemelerim", "My Try-Ons")}</Text><TouchableOpacity disabled={looksLoading} onPress={()=>void loadMyLooks()}><Text style={s.link}>{localize("Yenile ↻", "Refresh ↻")}</Text></TouchableOpacity></View>
    <Text style={s.small}>{localize("Oluşturduğun kıyafet denemeleri burada saklanır. Tekrar görüntülemek için AI hakkı harcamazsın.", "Your virtual try-ons are saved here. Viewing them again does not use AI credits.")}</Text>
    {looksLoading?<ActivityIndicator style={{marginTop:20}} color="#8050B5"/>:myLooks.length===0?
     <View style={s.looksEmpty}><Text style={s.emptyIcon}></Text><Text style={s.emptyText}>{localize("Henüz kayıtlı denemen yok", "No saved try-ons yet")}</Text></View>:
     <View style={s.lookGrid}>{myLooks.map(item=><TouchableOpacity key={item.id} style={s.lookTile} onPress={()=>setSelectedLook(item)}>
      <Image style={s.lookThumb} source={{uri:item.url}} resizeMode="cover"/>
      <Text style={s.lookDate}>{new Date(item.createdAt).toLocaleDateString(localize('tr-TR','en-US'))}</Text>
     </TouchableOpacity>)}</View>}
   </View>}
  </ScrollView>
 </View>;
}

const s=StyleSheet.create({
 root:{flex:1,backgroundColor:'#FFFFFF'},content:{padding:19,paddingBottom:90},
 tryTabs:{flexDirection:'row',borderRadius:17,borderWidth:1,borderColor:'#D8D6DC',marginBottom:15,overflow:'hidden'},tryTab:{flex:1,alignItems:'center',justifyContent:'center',minHeight:49},tryTabActive:{backgroundColor:'#69318A'},tryTabLabel:{color:'#69318A',fontWeight:'700',fontSize:13},tryTabLabelActive:{color:'#FFFFFF'},
 stepRow:{flexDirection:'row',gap:7,marginBottom:18},
 stepItem:{flex:1,flexDirection:'column',alignItems:'center',borderWidth:1,borderColor:'#ECE2F0',paddingVertical:12,backgroundColor:'#FFF',borderRadius:13},
 stepReady:{backgroundColor:'#F1E5F7',borderColor:'#C9A8D9'},
 stepNumber:{fontSize:11,color:'#7D468E',fontWeight:'800'},
 stepName:{fontSize:11,color:'#32253F',fontWeight:'800',marginTop:4},
 usageRow:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:12,borderBottomWidth:1,borderBottomColor:'#ECE4F0'},
 usageMain:{color:'#382748',fontSize:12,fontWeight:'800'},
 usageMeta:{color:'#80718F',fontSize:11,marginTop:4},
 usageCredit:{fontSize:12,fontWeight:'800'},
 usageCreditSpent:{color:'#7F4BA0'},
 usageCreditReturned:{color:'#447E65'},
 looksCard:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#E8DFF0',borderRadius:18,padding:16,marginTop:16},
 looksEmpty:{height:120,alignItems:'center',justifyContent:'center',backgroundColor:'#F7F3FA',borderRadius:12,marginTop:12},
 lookGrid:{flexDirection:'row',flexWrap:'wrap',gap:9,marginTop:15},
 lookTile:{width:'31%',backgroundColor:'#F7F3FA',borderRadius:10,overflow:'hidden',paddingBottom:6},
 lookThumb:{width:'100%',height:142},lookDate:{fontSize:10,color:'#705D83',textAlign:'center',marginTop:5},
 lookModalOverlay:{flex:1,backgroundColor:'rgba(20,12,32,0.65)',justifyContent:'center',padding:20},
 lookModalCard:{backgroundColor:'#FFF',borderRadius:20,padding:17,maxHeight:'90%'},
 lookLarge:{height:440,width:'100%',backgroundColor:'#F7F3FA',borderRadius:12},
 removeLookButton:{borderWidth:1,borderColor:'#E2B7C3',borderRadius:11,paddingVertical:13,alignItems:'center',marginTop:14},
 removeLookText:{color:'#9F3C5E',fontWeight:'800',fontSize:13},
 confirmLookCard:{backgroundColor:'#FFF',borderRadius:20,padding:20},
 confirmButtons:{flexDirection:'row',gap:10,marginTop:20},
 confirmCancel:{flex:1,paddingVertical:13,alignItems:'center',backgroundColor:'#EDE7F3',borderRadius:11},
 confirmCancelText:{color:'#5D4772',fontWeight:'800'},
 confirmDelete:{flex:1,paddingVertical:13,alignItems:'center',backgroundColor:'#A04768',borderRadius:11},
 confirmDeleteText:{color:'#FFF',fontWeight:'800'},
 primaryTryon:{backgroundColor:'#5A2475',borderRadius:14,paddingVertical:16,alignItems:'center',marginTop:14},
 primaryTryonText:{color:'#FFFFFF',fontWeight:'800',fontSize:13},
 resultCard:{padding:10,backgroundColor:'#F4EDF8',borderRadius:14,marginBottom:12},
 resultTitle:{color:'#372447',fontSize:15,fontWeight:'800',marginBottom:12},
 resultImage:{width:'100%',height:370},
 pendingCard:{padding:12,marginTop:14,backgroundColor:'#F5EFF8',borderRadius:14},
 pendingPhoto:{height:180,width:'100%'},
 back:{color:'#8050B5',fontWeight:'800',fontSize:13,marginBottom:22},
 eyebrow:{color:'#9575B0',fontSize:10,fontWeight:'800',letterSpacing:1.5},
 title:{fontSize:30,fontFamily:'serif',fontWeight:'600',color:'#25193A',marginTop:6},
 description:{color:'#6C607C',fontSize:13,lineHeight:21,marginTop:8,marginBottom:16},
 card:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#E8DFF0',borderRadius:18,padding:15,marginBottom:14},
 cardHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:11},
 cardTitle:{color:'#352346',fontSize:15,fontWeight:'800',marginBottom:8},
 link:{color:'#754BA3',fontSize:12,fontWeight:'800'},
 personPhoto:{width:'100%',height:260,backgroundColor:'#F2EEF7',borderRadius:14},
 emptyPerson:{minHeight:160,backgroundColor:'#F1EAF7',borderRadius:14,alignItems:'center',justifyContent:'center'},
 emptyIcon:{fontSize:35,color:'#855DB2'},emptyText:{color:'#76618A',fontSize:13,marginTop:7,fontWeight:'700'},
 small:{fontSize:11,color:'#81728E',lineHeight:18,marginTop:8},
 textAction:{marginTop:10},chosen:{alignItems:'center',backgroundColor:'#F7F3FA',borderRadius:14,padding:10},
 garmentImage:{height:150,width:'100%'},chosenName:{color:'#49385D',fontSize:12,fontWeight:'700',marginTop:8},
 emptyGarment:{height:110,backgroundColor:'#F7F3FA',borderRadius:14,alignItems:'center',justifyContent:'center'},
 consent:{backgroundColor:'#F8F4FC',borderRadius:12,padding:12,marginTop:12},
 consentText:{color:'#503B65',fontSize:12,fontWeight:'700',lineHeight:20},
 buttonRow:{flexDirection:'row',gap:9,marginTop:14},
 secondary:{flex:1,flexDirection:'row',justifyContent:'center',gap:6,backgroundColor:'#EDE4F5',borderRadius:12,alignItems:'center',paddingVertical:14},
 secondaryText:{color:'#6F4798',fontWeight:'800',fontSize:12},
 wardrobeButton:{flexDirection:'row',justifyContent:'center',gap:6,borderColor:'#DCC8EB',borderWidth:1,borderRadius:12,paddingVertical:13,alignItems:'center',marginTop:10},
 wardrobeText:{color:'#70489A',fontWeight:'800',fontSize:12},
 wardrobeList:{marginTop:18,borderTopWidth:1,borderColor:'#EEE5F4',paddingTop:15},
 wardrobeRow:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:9,borderBottomWidth:1,borderColor:'#F0EBF5'},
 thumbnail:{width:50,height:64,borderRadius:7,backgroundColor:'#F1EAF6'},
 wardrobeName:{fontWeight:'800',color:'#352647',fontSize:12},
 preview:{padding:16,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#E8DFF0',borderRadius:18},
 previewRow:{flexDirection:'row',gap:10,marginVertical:12},
 previewBox:{flex:1,height:200,borderRadius:13,backgroundColor:'#F4EDF8',alignItems:'center',justifyContent:'center'},
 previewImage:{width:'100%',height:'100%'},
 disabledButton:{backgroundColor:'#E8E2EE',borderRadius:12,alignItems:'center',padding:15,marginTop:8},
 disabledText:{color:'#82768D',fontWeight:'800',fontSize:12},
});
