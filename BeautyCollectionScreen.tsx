import { getLanguage, localize, localizeLabel } from './language';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PrizmaLineIcon from './PrizmaLineIcon';
import PrizmaProductDetail from './PrizmaProductDetail';
import LicensedProductImage from './LicensedProductImage';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, Modal, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { supabase } from './supabase';
import { addRoutineItem, getRoutineItems, type RoutinePeriod } from './RoutineStore';
import { selectBeautyPhoto, captureBeautyPhoto, removeBeautyBackground, uploadBeautyPhoto, getBeautyPhotoUrl, deleteBeautyPhoto, prepareBeautyPhotoFromUri, type BeautyPhoto } from './BeautyPhotoStore';

type Category = 'skin' | 'hair' | 'makeup';
type Status = 'want' | 'considering' | 'owned';
type Source = 'manual' | 'ai';

type Product = {
  id: string;
  user_id: string;
  category: Category;
  product_name: string;
  brand: string;
  status: Status;
  source: Source;
  notes: string;
  created_at: string;
  image_path?: string | null;
  image_source_url?: string | null;
  image_license_name?: string | null;
  image_license_url?: string | null;
  image_license_verified_at?: string | null;
  image_source_page?: string | null;
  inci_ingredients?: string | null;
  usage_instructions?: string | null;
  product_benefits?: string | null;
  product_cautions?: string | null;
};

type Props = {
  userId: string;
  recoveredCameraUri?:string|null;
  onRecoveredCameraHandled?:()=>void;
};

const categories: { key: Category; label: string }[] = [
  { key: 'skin', label: 'Cilt' },
  { key: 'hair', label: 'Saç' },
  { key: 'makeup', label: 'Makyaj' },
];

export default function BeautyCollectionScreen({ userId,recoveredCameraUri,onRecoveredCameraHandled }: Props) {
  const [category, setCategory] = useState<Category>('skin');
  const [categoryFilter,setCategoryFilter] = useState<Category|'all'>('all');
  const [detailProduct,setDetailProduct]=useState<Product|null>(null);
  const [lookupProduct,setLookupProduct]=useState<Product|null>(null);
  const [lookupLoading,setLookupLoading]=useState(false);
  const [lookupMessage,setLookupMessage]=useState('');
  const [imageOptions,setImageOptions]=useState<{name:string;brand:string;image:string;source_page:string;license_name:string;license_url:string;inci:string}[]>([]);
  const [shelf, setShelf] = useState<'owned' | 'wishlist'>('owned');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<Status>('considering');
  const [message, setMessage] = useState('');
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<BeautyPhoto | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [photoBusy, setPhotoBusy] = useState(false);
  const [backgroundRemoving,setBackgroundRemoving]=useState(false);
  const [routineBusy, setRoutineBusy] = useState<string | null>(null);
  const [routineSaved, setRoutineSaved] = useState<string[]>([]);

  // Android may terminate our Activity while the native camera is open.
  // Restore the exact collection draft rather than opening an unrelated screen.
  useEffect(()=>{
    if(!recoveredCameraUri)return;
    let alive=true;
    const restore=async()=>{
      setPhotoBusy(true);
      try{
        const raw=await AsyncStorage.getItem('prizma-collection-camera-draft:'+userId);
        if(!alive)return;
        if(raw){
          const saved=JSON.parse(raw) as {name?:string;brand?:string;notes?:string;category?:Category;status?:Status;shelf?:'owned'|'wishlist';editingId?:string};
          if(saved.shelf==='owned'||saved.shelf==='wishlist')setShelf(saved.shelf);
          if(saved.category&&['skin','hair','makeup'].includes(saved.category))setCategory(saved.category);
          if(saved.status&&['want','considering','owned'].includes(saved.status))setStatus(saved.status);
          if(typeof saved.name==='string')setName(saved.name);
          if(typeof saved.brand==='string')setBrand(saved.brand);
          if(typeof saved.notes==='string')setNotes(saved.notes);
          if(saved.editingId){
            const {data}=await supabase.from('beauty_collection').select('*').eq('id',saved.editingId).eq('user_id',userId).maybeSingle();
            if(alive&&data)setEditing(data as Product);
          }
        }
        const photo=await prepareBeautyPhotoFromUri(recoveredCameraUri);
        if(!alive)return;
        setSelectedPhoto(photo);setRemovePhoto(false);setFormOpen(true);
        setMessage(localize("Kamera fotoğrafın geri yüklendi. Ürünü kaydedebilirsin.", "Your camera photo was restored. You can save the product."));
      }catch(error){if(alive)setMessage(error instanceof Error?error.message:localize("Kamera fotoğrafı geri yüklenemedi.", "Could not restore the camera photo."));}
      finally{
        await AsyncStorage.removeItem('prizma-collection-camera-draft:'+userId).catch(()=>{});
        if(alive){setPhotoBusy(false);onRecoveredCameraHandled?.();}
      }
    };
    void restore();
    return()=>{alive=false;};
  },[recoveredCameraUri,userId]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setMessage('');

    const { data, error } = await supabase
      .from('beauty_collection')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Beauty collection load:', error);
      setMessage(localize("Koleksiyon yüklenemedi. Tekrar deneyebilirsin.", "Could not load your collection. Try again."));
    } else {
      const rows = (data || []) as Product[];
      setProducts(rows);
      const urls: Record<string, string> = {};
      await Promise.all(rows.filter(p => p.image_path).map(async product => {
        const url = await getBeautyPhotoUrl(product.image_path!);
        if (url) urls[product.id] = url;
      }));
      setPhotoUrls(urls);
    }

    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const resetForm = () => {
    setEditing(null);
    setName('');
    setBrand('');
    setNotes('');
    setStatus(shelf === 'owned' ? 'owned' : 'want');
    setSelectedPhoto(null);
    setRemovePhoto(false);
    setFormOpen(false);
  };

  const startEdit = (product: Product) => {
    setCategory(product.category);
    setEditing(product);
    setName(product.product_name);
    setBrand(product.brand);
    setNotes(product.notes);
    setStatus(product.status);
    setShelf(product.status === 'owned' ? 'owned' : 'wishlist');
    setSelectedPhoto(null);
    setRemovePhoto(false);
    setFormOpen(true);
  };

  const chooseBeautyPhoto = async () => {
    if (saving || photoBusy) return;
    setPhotoBusy(true);
    try {
      const photo = await selectBeautyPhoto();
      if (photo) { setSelectedPhoto(photo); setRemovePhoto(false); }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : localize("Fotoğraf seçilemedi.", "Could not select the photo."));
    } finally { setPhotoBusy(false); }
  };

  const takeBeautyPhoto = async () => {
    if (saving || photoBusy) return;
    setPhotoBusy(true);
    setMessage('');
    try {
      await AsyncStorage.setItem('prizma-collection-camera-draft:'+userId,JSON.stringify({name,brand,notes,status,shelf,category,editingId:editing?.id}));
      const photo = await captureBeautyPhoto('collection');
      await AsyncStorage.removeItem('prizma-collection-camera-draft:'+userId).catch(()=>{});
      if (photo) { setSelectedPhoto(photo); setRemovePhoto(false); }
    } catch (error) {
      void AsyncStorage.removeItem('prizma-collection-camera-draft:'+userId).catch(()=>{});
      setMessage(error instanceof Error ? error.message : localize("Fotoğraf çekilemedi.", "Could not take a photo."));
    } finally { setPhotoBusy(false); }
  };

  const applyBackgroundRemoval = async () => {
    if (photoBusy || saving) return;
    const source = selectedPhoto || (editing && !removePhoto ? photoUrls[editing.id] : null);
    if (!source) return;
    setPhotoBusy(true);setBackgroundRemoving(true);
    setMessage(localize("Arka plan kaldırılıyor...", "Removing background..."));
    try {
      const photo = await removeBeautyBackground(source);
      setSelectedPhoto(photo);
      setRemovePhoto(false);
      setMessage(localize("✓ Arka plan kaldırıldı. Kaydet ile saklayabilirsin.", "✓ Background removed. Tap Save to keep it."));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : localize("Arka plan kaldırılamadı.", "Could not remove the background."));
    } finally { setPhotoBusy(false);setBackgroundRemoving(false); }
  };

  const saveProduct = async () => {
    const cleanName = name.trim();
    if (!cleanName) { setMessage(localize("Lütfen ürünün adını yaz.", "Enter the product name.")); return; }
    if (cleanName.length > 200) { setMessage(localize("Ürün adı en fazla 200 karakter olabilir.", "The product name can be up to 200 characters.")); return; }
    if (saving || photoBusy) return;
    setSaving(true);
    setMessage('');
    let uploadedPath: string | null = null;
    try {
      if (selectedPhoto) uploadedPath = await uploadBeautyPhoto(userId, selectedPhoto);
      const oldPath = editing?.image_path || null;
      const newPath = uploadedPath || (removePhoto ? null : oldPath);
      const values = {
        category,
        product_name: cleanName,
        brand: brand.trim(),
        notes: notes.trim(),
        status,
        image_path: newPath,
      };
      const response = editing
        ? await supabase.from('beauty_collection').update(values)
            .eq('id', editing.id).eq('user_id', userId)
        : await supabase.from('beauty_collection').insert({
            ...values, user_id: userId, source: 'manual' as Source,
          });
      if (response.error) throw response.error;
      // Uploaded content is never deleted before the database points to the new image.
      if (oldPath && oldPath !== newPath) {
        void deleteBeautyPhoto(oldPath).catch(() => {});
      }
      resetForm();
      await loadProducts();
    } catch (error) {
      if (uploadedPath) void deleteBeautyPhoto(uploadedPath).catch(() => {});
      setMessage(error instanceof Error ? error.message : localize("Ürün kaydedilemedi.", "Could not save the product."));
    } finally { setSaving(false); }
  };

  const deleteProduct = (product: Product) => {
    setProductToDelete(product);
  };

  const confirmDelete = async () => {
    if (!productToDelete || deleting) return;

    setDeleting(true);
    const { error } = await supabase
      .from('beauty_collection')
      .delete()
      .eq('id', productToDelete.id)
      .eq('user_id', userId);

    setDeleting(false);

    if (error) {
      console.error('Beauty collection delete:', error);
      setMessage(localize("Ürün silinemedi. Lütfen tekrar dene.", "Could not delete the product. Try again."));
      setProductToDelete(null);
      return;
    }

    if (productToDelete.image_path) {
      void deleteBeautyPhoto(productToDelete.image_path).catch(() => {});
    }
    setProductToDelete(null);
    await loadProducts();
  };

  const findLicensedImage = async(product:Product)=>{
    if(lookupLoading)return;
    setLookupProduct(product);setLookupLoading(true);setLookupMessage('');setImageOptions([]);
    try{
      if(!product.brand.trim())throw new Error(localize('Önce ürünün markasını düzenleyip kaydet.', 'Add and save the product brand first.'));
      const {data,error}=await supabase.functions.invoke('lookup-beauty-image',{
        body:{name:product.product_name,brand:product.brand,language:getLanguage()},
      });
      if(error)throw new Error(localize('Ürün görseli kataloğuna erişilemedi.', 'Could not reach the product image catalog.'));
      if(data?.error)throw new Error(String(data.error));
      const candidates=Array.isArray(data?.candidates)?data.candidates:[];
      const safe=candidates.filter((item:any)=>item&&typeof item.name==='string'&&typeof item.image==='string'&&
        /^https:\/\/images\.openbeautyfacts\.org\//.test(item.image)&&
        typeof item.source_page==='string'&&item.source_page.startsWith('https://world.openbeautyfacts.org/product/'));
      setImageOptions(safe);
      if(!safe.length)setLookupMessage(localize('Bu ürün için yeterince güvenilir eşleşme bulunamadı. Farklı bir ürün fotoğrafı kullanmak yerine boş bırakıyoruz.', 'No reliable image match was found. You can add your own photo.'));
    }catch(error){setLookupMessage(error instanceof Error?error.message:localize('Ürün görseli bulunamadı.', 'No product image was found.'));}
    finally{setLookupLoading(false);}
  };
  const attachLicensedImage=async(candidate:{name:string;brand:string;image:string;source_page:string;license_name:string;license_url:string;inci:string})=>{
    if(!lookupProduct||lookupLoading)return;
    setLookupLoading(true);setLookupMessage('');
    try{
      const {error}=await supabase.from('beauty_collection').update({
        image_source_url:candidate.image,
        image_source_page:candidate.source_page,
        image_license_name:candidate.license_name,
        image_license_url:candidate.license_url,
        image_license_verified_at:new Date().toISOString(),
      }).eq('id',lookupProduct.id).eq('user_id',userId);
      if(error)throw error;
      setLookupProduct(null);setImageOptions([]);
      await loadProducts();
      setMessage(localize("Kaynak bilgili ürün fotoğrafı kaydedildi. Görseldeki ambalajın aynı ürün olduğundan emin ol.", "Product photo and source saved. Check that the packaging matches the product."));
    }catch(error){setLookupMessage(error instanceof Error?error.message:localize("Görsel kaydedilemedi.", "Could not save the image."));}
    finally{setLookupLoading(false);}
  };
  const chooseRoutine = (product: Product) => {
    Alert.alert(localize("Rutine Ekle", "Add to Routine"), product.product_name, [
      {text:'Vazgeç',style:'cancel'},
      {text:'Sabah',onPress:()=>void addCollectionToRoutine(product,'Sabah')},
      {text:'Akşam',onPress:()=>void addCollectionToRoutine(product,'Akşam')},
    ]);
  };

  const addCollectionToRoutine = async (product: Product, routinePeriod: RoutinePeriod) => {
    const key = product.id + ':' + routinePeriod;
    if (routineBusy || routineSaved.includes(key)) return;
    setRoutineBusy(key);
    setMessage('');
    try {
      const existing = await getRoutineItems(userId);
      const label = (product.brand ? product.brand + ' — ' : '') + product.product_name;
      const duplicate = existing.some(item =>
        item.title === label && item.period === routinePeriod && (item.category || 'skin') === product.category
      );
      if (duplicate) {
        setRoutineSaved(old => [...old, key]);
        setMessage(localize("Bu ürün seçtiğin rutinde zaten var.", "This product is already in the selected routine."));
        return;
      }
      await addRoutineItem(userId, {
        title: label,
        category: product.category,
        period: routinePeriod,
        source: 'manual',
        note: product.notes || undefined,
      });
      setRoutineSaved(old => [...old, key]);
      setMessage('✓ ' + product.product_name + ' ' + routinePeriod.toLowerCase() + ' rutinine eklendi.');
    } catch {
      setMessage(localize("Ürün rutine eklenemedi. Tekrar deneyebilirsin.", "Could not add the product to your routine. Try again."));
    } finally { setRoutineBusy(null); }
  };

  const visible = products.filter(p => (categoryFilter === 'all' || p.category === categoryFilter) && (shelf === 'owned' ? p.status === 'owned' : p.status !== 'owned'));
  const shelfCount = (next: 'owned' | 'wishlist') => products.filter(p => next === 'owned' ? p.status === 'owned' : p.status !== 'owned').length;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.eyebrow}>PRİZMA BEAUTY </Text>
      <Text style={styles.title}>{localize("Ürün Koleksiyonum", "My Product Collection")}</Text>
      <Text style={styles.description}>{localize("Sahip olduğun ve almak istediğin güzellik ürünlerini düzenle.", "Organize the beauty products you own and want.")}</Text>

      <Modal visible={!!lookupProduct} transparent animationType="slide" onRequestClose={()=>setLookupProduct(null)}>
        <View style={styles.lookupOverlay}>
          <View style={styles.lookupSheet}>
            <View style={styles.lookupHeading}>
              <Text style={styles.lookupTitle}>{localize("Ürün Görseli Bul", "Find a Product Image")}</Text>
              <TouchableOpacity onPress={()=>setLookupProduct(null)} accessibilityRole="button"><Text style={styles.lookupClose}>×</Text></TouchableOpacity>
            </View>
            <Text style={styles.lookupInfo}>{localize("Yalnızca Open Beauty Facts kaynağından gelen görseller. Ürün ve ambalajın tam eşleştiğini kontrol et.", "Images come from Open Beauty Facts. Check that the product and packaging match exactly.")}</Text>
            {lookupLoading&&<ActivityIndicator color="#69318A" style={{margin:16}}/>}
            {!!lookupMessage&&<Text style={styles.lookupMessage}>{lookupMessage}</Text>}
            <ScrollView style={{maxHeight:470}}>
              {imageOptions.map((item,index)=><TouchableOpacity key={index} disabled={lookupLoading} onPress={()=>{void attachLicensedImage(item);}} style={styles.lookupCandidate}>
                <Image source={{uri:item.image}} resizeMode="contain" style={styles.lookupPhoto}/>
                <View style={{flex:1}}><Text style={styles.lookupCandidateTitle}>{item.brand}</Text>
                  <Text style={styles.lookupCandidateSub} numberOfLines={2}>{item.name}</Text>
                  <Text style={styles.lookupCredit}>Open Beauty Facts · CC BY-SA 3.0</Text>
                  <Text style={styles.lookupSelect}>{localize("Bu Görseli Kullan ›", "Use This Image ›")}</Text></View>
              </TouchableOpacity>)}
            </ScrollView>
            <Text style={styles.lookupTerms}>{localize("Kaynağı ve lisansı ürün detayında gösterilir. Görseldeki marka ambalajına ilişkin başka haklar bulunabilir.", "The product details show the source and license. Separate rights may apply to the branded packaging shown.")}</Text>
          </View>
        </View>
      </Modal>
      <Modal visible={!!detailProduct} animationType="slide" onRequestClose={()=>setDetailProduct(null)}>
        {detailProduct&&<PrizmaProductDetail product={detailProduct} photoUrl={photoUrls[detailProduct.id]}
          onBack={()=>setDetailProduct(null)} onAddRoutine={()=>{chooseRoutine(detailProduct);}}
          onAddCollection={()=>setDetailProduct(null)} onEdit={()=>{const p=detailProduct;setDetailProduct(null);startEdit(p);}}/>}
      </Modal>
      <View style={styles.shelfTabs}>
        {([['owned','Sahip Olduklarım'],['wishlist','İstek Listem']] as const).map(([key,label])=>(
          <TouchableOpacity key={key} accessibilityRole="tab" accessibilityState={{selected:shelf===key}}
            style={[styles.shelfTab,shelf===key&&styles.shelfTabActive]}
            onPress={()=>{if(formOpen)resetForm();setShelf(key);setStatus(key==='owned'?'owned':'want');}}>
            <Text style={[styles.shelfLabel,shelf===key&&styles.shelfLabelActive]}>{key === "owned" ? localize("Sahip Olduklarım", "Owned") : localize("İstek Listem", "Wishlist")} ({shelfCount(key)})</Text>
          </TouchableOpacity>
        ))}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryFilterRow}>
        {([{key:'all',label:'Tümü'},...categories] as {key:Category|'all';label:string}[]).map(item=>(
          <TouchableOpacity key={item.key} style={[styles.filterChip,categoryFilter===item.key&&styles.filterChipActive]} onPress={()=>setCategoryFilter(item.key)}>
           <Text style={[styles.filterChipText,categoryFilter===item.key&&styles.filterChipTextActive]}>{localizeLabel(item.label)}</Text>
          </TouchableOpacity>))}
      </ScrollView>

      {!formOpen && (
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => {
            resetForm();
            setFormOpen(true);
          }}
        >
          <Text style={styles.addButtonText}>{localize("＋ Yeni Ürün Ekle", "＋ Add New Product")}</Text>
        </TouchableOpacity>
      )}

      {formOpen && (
        <View style={styles.card}>
          <Text style={styles.editorialTitle}>
            {editing ? localize("Ürünü Düzenle", "Edit Product") : localize("Yeni Ürün", "New Product")}
          </Text>

          <Text style={styles.label}>{localize("Ürün fotoğrafı (isteğe bağlı)", "Product photo (optional)")}</Text>
          {(selectedPhoto?.uri || (editing && !removePhoto ? photoUrls[editing.id] : null)) ? (
            <Image source={{ uri: selectedPhoto?.uri || photoUrls[editing!.id] }} style={styles.photoPreview} resizeMode="contain" />
          ) : (
            <TouchableOpacity accessibilityRole="button" disabled={photoBusy || saving} style={styles.photoPlaceholder} onPress={() => void chooseBeautyPhoto()}><PrizmaLineIcon name="camera" size={24}/><Text style={styles.photoPlaceholderText}>{localize("Fotoğraf Ekle", "Add Photo")}</Text></TouchableOpacity>
          )}
          <View style={styles.photoActionRow}>
            <TouchableOpacity style={styles.photoButton} disabled={photoBusy || saving} onPress={() => void chooseBeautyPhoto()}>
              <Text style={styles.photoButtonText}>{photoBusy ? localize("İşleniyor...", "Processing…") : localize("Galeriden Seç", "Choose from Gallery")}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.photoButton} disabled={photoBusy || saving} onPress={() => void takeBeautyPhoto()}>
              <Text style={styles.photoButtonText}>{photoBusy ? localize("İşleniyor...", "Processing…") : localize("Fotoğraf Çek", "Take Photo")}</Text>
            </TouchableOpacity>
          </View>
          {(selectedPhoto || (editing && editing.image_path && !removePhoto)) && (
            <View style={styles.photoActionRow}>
              <TouchableOpacity style={styles.backgroundButton} disabled={photoBusy || saving} onPress={() => void applyBackgroundRemoval()}>
                <Text style={styles.backgroundButtonText}>{backgroundRemoving?localize("Arka plan kaldırılıyor...", "Removing background..."):localize("Arka Planı Kaldır", "Remove Background")}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.removePhotoButton} disabled={photoBusy || saving} onPress={() => { setSelectedPhoto(null); setRemovePhoto(true); }}>
                <Text style={styles.removePhotoText}>{localize("Fotoğrafı Kaldır", "Remove Photo")}</Text>
              </TouchableOpacity>
            </View>
          )}

          {backgroundRemoving&&<View style={{flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',padding:9}}><ActivityIndicator color="#69318A" size="small"/><Text style={{fontSize:12,color:'#69318A'}}>{localize("Arka plan kaldırılıyor...", "Removing background...")}</Text></View>}
          <Text style={styles.label}>{localize("Ürün adı *", "Product name *")}</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder={localize("Örn. Nemlendirici krem", "E.g. moisturizer")}
            maxLength={200}
          />

          <Text style={styles.label}>{localize("Marka (isteğe bağlı)", "Brand (optional)")}</Text>
          <TextInput
            style={styles.input}
            value={brand}
            onChangeText={setBrand}
            placeholder={localize("Marka adı", "Brand name")}
          />

          <Text style={styles.label}>{localize("Alışveriş durumun", "Shopping status")}</Text>
          <View style={styles.statusRow}>
            {([
              { key: 'owned' as Status, label: 'Sahibim' },
              { key: 'want' as Status, label: 'İstek Listemde' },
              { key: 'considering' as Status, label: 'Düşünüyorum' },
            ]).map(item => (
              <TouchableOpacity
                key={item.key}
                style={[
                  styles.statusOption,
                  status === item.key && styles.selectedStatus,
                ]}
                onPress={() => setStatus(item.key)}
              >
                <Text style={styles.statusText}>{localizeLabel(item.label)}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>{localize("Notların (isteğe bağlı)", "Your notes (optional)")}</Text>
          <TextInput
            style={[styles.input, styles.notesInput]}
            value={notes}
            onChangeText={setNotes}
            placeholder={localize("Bu ürünü neden kaydetmek istiyorsun?", "Why do you want to save this product?")}
            multiline
          />

          <TouchableOpacity
            style={styles.addButton}
            onPress={() => { void saveProduct(); }}
            disabled={saving || photoBusy}
          >
            {saving
              ? <ActivityIndicator color="#FFFFFF" />
              : <Text style={styles.addButtonText}>{localize("Kaydet", "Save")}</Text>}
          </TouchableOpacity>

          <TouchableOpacity onPress={resetForm}>
            <Text style={styles.cancelText}>{localize("Vazgeç", "Cancel")}</Text>
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <ActivityIndicator color="#69318A" size="large" />
      ) : visible.length === 0 ? (
        <View style={styles.card}>
          <View style={{alignItems:"center",marginBottom:12}}><PrizmaLineIcon name="bag" size={42}/></View>
          <Text style={styles.cardTitle}>{localize("Koleksiyonun henüz boş", "Your collection is empty")}</Text>
          <Text style={styles.description}>{localize("Beğendiğin ürünleri burada biriktirebilirsin.", "Save your favorite products here.")}</Text>
        </View>
      ) : (
        <View style={styles.productGrid}>
          {visible.map(product => (
            <View key={product.id} style={styles.productCard}>
              <View style={styles.cardTop}>
                <Text style={styles.ownedBadge}>{product.status==='owned'?localize("✓ Sahip", "✓ Owned"):localize("♡ İstek", "♡ Wishlist")}</Text>
                <TouchableOpacity onPress={()=>setDetailProduct(product)} accessibilityLabel={localize("Ürün detaylarını aç", "Open product details")}><Text style={styles.cardHeart}>♡</Text></TouchableOpacity>
              </View>
              <TouchableOpacity style={styles.productImageArea} onPress={()=>setDetailProduct(product)}>
                {photoUrls[product.id]?<Image source={{uri:photoUrls[product.id]}} style={styles.productPhoto} resizeMode="contain"/>:
                <LicensedProductImage alt={product.product_name} height={135} url={product.image_source_url}
                  licenseStatus={product.image_source_url&&product.image_license_verified_at&&product.image_license_name&&product.image_license_url?'approved':'unknown'}/>}
              </TouchableOpacity>
              <Text style={styles.productBrand} numberOfLines={1}>{product.brand||'Ürün'}</Text>
              <Text style={styles.productName} numberOfLines={2}>{product.product_name}</Text>
              <TouchableOpacity style={styles.routineTileAction} disabled={!!routineBusy} onPress={()=>{chooseRoutine(product);}}>
                <Text style={styles.routineTileText}>{localize("+ Rutine Ekle", "+ Add to Routine")}</Text>
              </TouchableOpacity>
              {!photoUrls[product.id]&&!product.image_source_url&&<TouchableOpacity onPress={()=>{void findLicensedImage(product);}} style={styles.findImageAction}>
                <Text style={styles.findImageText}>{localize("▧  Ürün Görseli Bul", "▧  Find Product Image")}</Text>
              </TouchableOpacity>}
              <View style={styles.productActions}>
                <TouchableOpacity style={styles.productAction} onPress={()=>startEdit(product)}><Text style={styles.actionText}>{localize("Düzenle", "Edit")}</Text></TouchableOpacity>
                <TouchableOpacity style={styles.productAction} onPress={()=>deleteProduct(product)}><Text style={styles.deleteText}>{localize("Sil", "Delete")}</Text></TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}

      {!!message && <Text style={styles.description}>{message}</Text>}

      <Modal
        visible={productToDelete !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleting) setProductToDelete(null);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalSymbol}></Text>
            <Text style={styles.modalTitle}>{localize("Ürünü koleksiyonundan kaldır?", "Remove this product from your collection?")}</Text>
            <Text style={styles.modalDescription}>
              {productToDelete?.product_name} koleksiyonundan silinecek.
            </Text>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancel}
                disabled={deleting}
                onPress={() => setProductToDelete(null)}
              >
                <Text style={styles.modalCancelText}>{localize("Vazgeç", "Cancel")}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalDelete}
                disabled={deleting}
                onPress={() => { void confirmDelete(); }}
              >
                {deleting
                  ? <ActivityIndicator color="#FFFFFF" />
                  : <Text style={styles.modalDeleteText}>Evet, Sil</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  findImageAction:{minHeight:39,justifyContent:'center',marginTop:6},findImageText:{fontSize:11,color:'#69318A',fontWeight:'700',textAlign:'center'},
  lookupOverlay:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(36,33,36,.35)'},
  lookupSheet:{backgroundColor:'#FFFFFF',borderTopLeftRadius:25,borderTopRightRadius:25,padding:18,paddingBottom:30},
  lookupHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  lookupTitle:{fontSize:20,fontWeight:'700',color:'#242124'},lookupClose:{fontSize:28,color:'#242124'},
  lookupInfo:{fontSize:12,color:'#6E6872',lineHeight:19,marginVertical:13},
  lookupMessage:{fontSize:12,color:'#69318A',paddingVertical:12},
  lookupCandidate:{flexDirection:'row',gap:14,minHeight:123,borderWidth:1,borderColor:'#D8D6DC',borderRadius:15,marginBottom:9,padding:11,alignItems:'center'},
  lookupPhoto:{height:105,width:93},lookupCandidateTitle:{fontSize:13,color:'#242124',fontWeight:'700'},
  lookupCandidateSub:{fontSize:12,color:'#6E6872',marginTop:4},lookupCredit:{fontSize:10,color:'#6E6872',marginTop:6},
  lookupSelect:{fontSize:12,fontWeight:'700',color:'#69318A',marginTop:8},
  lookupTerms:{fontSize:10,lineHeight:17,color:'#6E6872',marginTop:10},

  categoryFilterRow:{flexDirection:'row',gap:8,paddingBottom:11},
  filterChip:{minHeight:39,paddingHorizontal:16,borderRadius:21,borderWidth:1,borderColor:'#D8D6DC',alignItems:'center',justifyContent:'center',backgroundColor:'#FFFFFF'},
  filterChipActive:{borderColor:'#69318A'},filterChipText:{fontSize:12,color:'#242124'},filterChipTextActive:{color:'#69318A',fontWeight:'700'},
  cardTop:{minHeight:27,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  ownedBadge:{fontSize:10,color:'#69318A',fontWeight:'700'},cardHeart:{fontSize:23,color:'#69318A'},
  productImageArea:{width:'100%',height:139,alignItems:'center',justifyContent:'center',backgroundColor:'#FFFFFF'},
  routineTileAction:{marginTop:10,minHeight:41,borderRadius:11,backgroundColor:'#69318A',alignItems:'center',justifyContent:'center'},
  routineTileText:{fontSize:12,color:'#FFFFFF',fontWeight:'700'},

  shelfTabs: { flexDirection:'row', gap:8, marginBottom:13 },
  shelfTab: { flex:1,minHeight:48,backgroundColor:'#FFFFFF',borderRadius:13,borderWidth:1,borderColor:'#D8D6DC',alignItems:'center',justifyContent:'center' },
  shelfTabActive: { backgroundColor:'#69318A',borderColor:'#69318A' },
  shelfLabel: { fontSize:12,fontWeight:'700',color:'#6E6872' },
  shelfLabelActive: { color:'#FFFFFF' },
  expandButton:{minHeight:42,justifyContent:'center',marginTop:6},
  expandText:{color:'#69318A',fontSize:11,fontWeight:'700'},
  detailsPanel:{marginTop:5,paddingTop:9,borderTopWidth:1,borderColor:'#D8D6DC'},
  detailsTitle:{fontSize:11,color:'#242124',fontWeight:'700',marginTop:8},
  detailsText:{fontSize:11,color:'#6E6872',lineHeight:16,marginTop:4},
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  productCard: { width: '48%', minHeight: 285, borderWidth: 1, borderColor: '#D8D6DC', borderRadius: 15, padding: 10, backgroundColor: '#FFFFFF', marginBottom: 4 },
  productBrand: { color: '#6E6872', fontSize: 11, marginTop: 4 },
  productNote: { color: '#6E6872', fontSize: 11, marginTop: 6 },
  productActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  productAction: { minHeight: 44, justifyContent: 'center' },

  productPhoto: { width: '100%', height: 135, borderRadius: 12, backgroundColor: '#F3EAF8', marginBottom: 13 },
  photoPreview: { width: '100%', height: 180, backgroundColor: '#F3EAF8', borderRadius: 14, marginBottom: 10 },
  editorialTitle: { fontFamily: 'serif', fontStyle: 'italic', fontSize: 30, color: '#42205B', marginBottom: 12 },
  photoPlaceholder: { gap: 6, borderWidth: 1, borderStyle: 'dashed', borderColor: '#9D78B1', backgroundColor: '#F3EAF8', height: 88, justifyContent: 'center', alignItems: 'center', borderRadius: 14, marginBottom: 9 },
  photoPlaceholderText: { color: '#857A91', fontSize: 12 },
  photoButton: { backgroundColor: '#F3EAF8', padding: 12, borderRadius: 13, alignItems: 'center', marginBottom: 9 },
  photoButtonText: { color: '#5C3C78', fontWeight: '800', fontSize: 12 },
  photoActionRow: { flexDirection: 'row', gap: 7, flexWrap: 'wrap', marginBottom: 6 },
  backgroundButton: { backgroundColor: '#69318A', borderRadius: 11, padding: 10 },
  backgroundButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  removePhotoButton: { borderRadius: 11, padding: 10, borderWidth: 1, borderColor: '#DDCFEB' },
  removePhotoText: { color: '#624D74', fontSize: 11, fontWeight: '800' },
  photoTip: { color: '#857A91', fontSize: 10, lineHeight: 15, marginBottom: 13 },
  routinePeriodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 13 },
  routinePeriodChip: { paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#F0E8F7', borderRadius: 14 },
  routinePeriodActive: { backgroundColor: '#69318A' },
  routinePeriodLabel: { color: '#554365', fontSize: 12, fontWeight: '700' },
  routinePeriodLabelActive: { color: '#FFFFFF' },
  routineAddButton: { backgroundColor: '#69318A', paddingVertical: 11, paddingHorizontal: 14, borderRadius: 12, marginTop: 12 },
  routineAddText: { color: '#FFFFFF', textAlign: 'center', fontWeight: '800', fontSize: 12 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(23, 16, 40, 0.55)',
    justifyContent: 'center',
    padding: 25,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    padding: 25,
    alignItems: 'center',
  },
  modalSymbol: {
    color: '#69318A',
    fontSize: 35,
    marginBottom: 12,
  },
  modalTitle: {
    color: '#242124',
    fontSize: 21,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12,
  },
  modalDescription: {
    color: '#6E6872',
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 25,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  modalCancel: {
    flex: 1,
    padding: 15,
    borderRadius: 14,
    backgroundColor: '#F3EAF8',
    alignItems: 'center',
  },
  modalCancelText: {
    color: '#69318A',
    fontWeight: '800',
  },
  modalDelete: {
    flex: 1,
    padding: 15,
    borderRadius: 14,
    backgroundColor: '#69318A',
    alignItems: 'center',
  },
  modalDeleteText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 20, paddingBottom: 45, gap: 15 },
  eyebrow: {
    color: '#9A78C5', fontSize: 11,
    fontWeight: '800', letterSpacing: 2,
  },
  title: { color: '#242124', fontSize: 27, fontWeight: '800' },
  description: { color: '#6E6872', fontSize: 13, lineHeight: 21 },
  tabs: { flexDirection: 'row', gap: 7 },
  tab: {
    flex: 1, backgroundColor: '#FFFFFF',
    paddingVertical: 14, borderRadius: 14,
    alignItems: 'center',
  },
  activeTab: { backgroundColor: '#F3EAF8' },
  tabText: { color: '#6E6872', fontWeight: '700' },
  activeTabText: { color: '#69318A' },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 20,
    padding: 18, gap: 10,
  },
  cardTitle: { color: '#242124', fontSize: 17, fontWeight: '800' },
  addButton: {
    backgroundColor: '#69318A', padding: 16,
    borderRadius: 16, alignItems: 'center',
  },
  addButtonText: { color: '#FFFFFF', fontWeight: '800' },
  label: { color: '#69318A', fontWeight: '700', fontSize: 13 },
  input: {
    backgroundColor: '#FFFFFF', borderRadius: 12,
    padding: 13, color: '#242124',
  },
  notesInput: { minHeight: 85, textAlignVertical: 'top' },
  statusRow: { flexDirection: 'row', gap: 8 },
  statusOption: {
    flex: 1, padding: 12, borderRadius: 12,
    backgroundColor: '#FFFFFF', alignItems: 'center',
  },
  selectedStatus: { backgroundColor: '#F3EAF8' },
  statusText: {
    color: '#69318A', fontSize: 12,
    fontWeight: '700', textAlign: 'center',
  },
  cancelText: {
    textAlign: 'center', color: '#6E6872',
    padding: 10, fontWeight: '700',
  },
  emptyIcon: { fontSize: 36, color: '#69318A' },
  productName: { color: '#242124', fontSize: 17, fontWeight: '800' },
  tag: { color: '#69318A', fontSize: 12, fontWeight: '700' },
  source: { color: '#9A78C5', fontSize: 12 },
  actions: {
    flexDirection: 'row', justifyContent: 'flex-end',
    gap: 25, marginTop: 8,
  },
  actionText: { color: '#69318A', fontWeight: '800' },
  deleteText: { color: '#C05B73', fontWeight: '800' },
});
