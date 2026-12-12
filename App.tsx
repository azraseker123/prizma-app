import { languageReady, localize, useLanguage } from './language';
import PrizmaBeautyV2 from './PrizmaBeautyV2';
import PrizmaNavIcon from './PrizmaNavIcon';
import PrizmaHomeV2 from './PrizmaHomeV2';
import PrizmaPackingScreen from './PrizmaPackingScreen';
import PrizmaCalendar from './PrizmaCalendar';
import PrizmaProfileScreen, { launchPageKey } from './PrizmaProfileScreen';
import RoutineScreen from './RoutineScreen';
import { PrizmaHome, PrizmaStudio, PrizmaBeauty, PrizmaProfile, type PrizmaPage } from './PrizmaExperience';
import PrizmaChatScreen from './PrizmaChatScreen';
import { PRIZMA_COLORS as C } from './theme';
import PrizmaConfirm from './PrizmaConfirm';
import PrizmaNotice, { type NoticeType } from './PrizmaNotice';
import ShoppingDecisionScreen from './ShoppingDecisionScreen';
import OutfitAIScreen from './OutfitAIScreen';
import SkinAnalysisScreen from './SkinAnalysisScreen';
import BeautyCollectionScreen from './BeautyCollectionScreen';
import BeautyAdviceScreen from './BeautyAdviceScreen';
import OnboardingScreen, { type OnboardingAnswers } from './OnboardingScreen';
import React, { useState, useEffect, useRef } from 'react';
import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PENDING_TRYON_CAMERA_KEY } from './TryOnPhotoStore';
import { PENDING_BEAUTY_CAMERA_KEY } from './BeautyPhotoStore';

import {
  SafeAreaView,
  StatusBar,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
  TextInput,
  ActivityIndicator,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
} from 'react-native';

import { supabase } from './supabase';
import AuthScreen from './AuthScreen';
import WardrobeScreen from './WardrobeScreen';
import TryOnProfileScreen from './TryOnProfileScreen';
import HomeTryOnScreen from './HomeTryOnScreen';

type Tab =
  | 'Ana Sayfa'
  | 'Stil Stüdyosu'
  | 'Kombin Oluştur'
  | 'Gardırop'
  | 'PRİZMA AI'
  | 'Güzellik'
  | 'Profil' | 'Deneme Fotoğrafım' | 'Sanal Deneme' | 'Alışveriş' | 'Cilt Analizi' | 'Bakım Koleksiyonum' | 'Cilt Danışmanı' | 'Bakım Rutini' | 'Stil Takvimi' | 'Valiz AI';



const tabs: { name: Tab; icon: string }[] = [
  { name: 'Ana Sayfa', icon: '⌂' },
  { name: 'Gardırop', icon: '♧' },
  { name: 'PRİZMA AI', icon: '◎' },
  { name: 'Güzellik', icon: '◉' },
  { name: 'Profil', icon: '○' },
];

function EditorialCard({
  icon,
  title,
  description,
  color,
  onPress,
}: {
  icon: string;
  title: string;
  description: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.editorialCard, { backgroundColor: color }]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={styles.cardTop}>
        <Text style={styles.cardIcon}>{icon}</Text>
        <Text style={styles.cardArrow}>↗</Text>
      </View>
      <View>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardDescription}>{description}</Text>
      </View>
    </TouchableOpacity>
  );
}

const englishNavigation: Record<string, string> = {"Ana Sayfa": "Home", "Gardırop": "Wardrobe", "PRİZMA AI": "PRİZMA AI", "Güzellik": "Beauty", "Profil": "Profile"};

export default function App() {
  useLanguage();
  const [languageLoaded, setLanguageLoaded] = useState(false);
  useEffect(() => { void languageReady.then(() => setLanguageLoaded(true)); }, []);

  const [deleteVisible, setDeleteVisible] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [beautyCategory, setBeautyCategory] = useState<'skin' | 'hair' | 'makeup'>('skin');


  const [notice, setNotice] = useState<{
    type: NoticeType;
    title: string;
    message: string;
  } | null>(null);

  const showNotice = (
    type: NoticeType,
    title: string,
    message: string
  ) => setNotice({ type, title, message });


  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileLoadError, setProfileLoadError] = useState(false);
  const [profileRetry, setProfileRetry] = useState(0);

  const [onboardingDone, setOnboardingDone] = useState(false);
  const [savingOnboarding, setSavingOnboarding] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [loadingEditProfile, setLoadingEditProfile] = useState(false);
  const [savingEditProfile, setSavingEditProfile] = useState(false);
  const [profileAnswers, setProfileAnswers] = useState<OnboardingAnswers>({});



  const [recoveryMode, setRecoveryMode] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [tab, setTab] = useState<Tab>('Ana Sayfa');
  const [wardrobeAddTrigger,setWardrobeAddTrigger]=useState(0);
  const [recoveredCameraUri, setRecoveredCameraUri] = useState<string | null>(null);
  const [recoveredCameraPurpose, setRecoveredCameraPurpose] = useState<'person' | 'garment' | 'collection' | 'routine' | 'chat'>('garment');
  const tabHistoryRef = useRef<Tab[]>([]);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    // Expo can recreate the Android activity during capture. Route only to the
    // screen that explicitly launched the camera; never assume "try-on".
    void (async () => {
      const [beautyRaw,tryOnRaw]=await Promise.all([
        AsyncStorage.getItem(PENDING_BEAUTY_CAMERA_KEY),
        AsyncStorage.getItem(PENDING_TRYON_CAMERA_KEY),
      ]);
      const result=await ImagePicker.getPendingResultAsync();
      if(!active)return;
      if(!result||!('assets' in result)||result.canceled||!result.assets?.[0]?.uri)return;
      let purpose:'person'|'garment'|'collection'|'routine'|'chat'|null=null;
      try{
        const beauty=beautyRaw?JSON.parse(beautyRaw):null;
        if(beauty&&Date.now()-Number(beauty.time)<10*60*1000&&['collection','routine','chat'].includes(beauty.purpose))purpose=beauty.purpose;
      }catch{}
      if(!purpose){
        try{
          const tryOn=tryOnRaw?JSON.parse(tryOnRaw):null;
          if(tryOn&&Date.now()-Number(tryOn.time)<10*60*1000&&['person','garment'].includes(tryOn.purpose))purpose=tryOn.purpose;
        }catch{}
      }
      await Promise.all([
        AsyncStorage.removeItem(PENDING_BEAUTY_CAMERA_KEY),
        AsyncStorage.removeItem(PENDING_TRYON_CAMERA_KEY),
      ]);
      if(purpose&&active){setRecoveredCameraPurpose(purpose);setRecoveredCameraUri(result.assets[0].uri);}
    })().catch(error=>console.warn('Camera recovery unavailable:',error));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (recoveredCameraUri && session?.user.id && onboardingDone){
      const target:Tab=recoveredCameraPurpose==='person'?'Deneme Fotoğrafım':recoveredCameraPurpose==='garment'?'Sanal Deneme':recoveredCameraPurpose==='collection'?'Bakım Koleksiyonum':recoveredCameraPurpose==='routine'?'Bakım Rutini':'PRİZMA AI';
      setTab(target);
    }
  }, [recoveredCameraUri, recoveredCameraPurpose, session?.user.id, onboardingDone]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !session?.user.id || !onboardingDone || editingProfile) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (logoutVisible) {
        setLogoutVisible(false);
        return true;
      }
      if (keyboardVisible) {
        Keyboard.dismiss();
        return true;
      }
      const previous = tabHistoryRef.current.pop();
      if (previous) {
        setTab(previous);
      } else if (tab !== 'Ana Sayfa') {
        setTab('Ana Sayfa');
      }
      // On the main screen, avoid an accidental app exit.
      return true;
    });
    return () => subscription.remove();
  }, [session?.user.id, onboardingDone, editingProfile, tab, logoutVisible, keyboardVisible]);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { shown.remove(); hidden.remove(); };
  }, []);

  useEffect(() => {
    const handleRecoveryLink = async (url: string | null) => {
      if (!url) return;

      const fragment = url.split('#')[1] || '';
      const query = url.split('?')[1]?.split('#')[0] || '';
      const params = new URLSearchParams(fragment || query);

      if (params.get('type') !== 'recovery') return;

      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');

      if (!accessToken || !refreshToken) {
        showNotice('error', localize("Bağlantı geçersiz", "Invalid link"),
          localize("Yeni bir şifre sıfırlama bağlantısı iste.", "Request a new password reset link."));
        return;
      }

      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });

      if (error) {
        showNotice('error', localize("Bağlantı açılamadı", "Could not open the link"),
          localize("Bağlantı süresi dolmuş olabilir.", "The link may have expired."));
      } else {
        setRecoveryMode(true);
      }
    };

    Linking.getInitialURL()
      .then(handleRecoveryLink)
      .catch(() => {});

    const subscription = Linking.addEventListener(
      'url',
      ({ url }) => {
        void handleRecoveryLink(url);
      }
    );

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => setSession(null))
      .finally(() => setAuthLoading(false));

    const { data: listener } =
      supabase.auth.onAuthStateChange((_event, newSession) => {
        setSession(newSession);
        setAuthLoading(false);
      });

    return () => listener.subscription.unsubscribe();
  }, []);


  useEffect(() => {
    let cancelled = false;

    if (!session?.user.id) {
      setOnboardingDone(false);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    setProfileLoadError(false);

    const userId = session.user.id;
    Promise.all([
      supabase.from('user_profiles').select('onboarding_completed').eq('user_id', userId).maybeSingle(),
      AsyncStorage.getItem(launchPageKey(userId)).catch(() => null),
    ]).then(([{ data, error }, launchPage]) => {
        if (cancelled) return;

        if (error) {
          showNotice('error', localize("Profil yüklenemedi", "Could not load your profile"),
            localize("İnternet bağlantını kontrol edip tekrar dene.", "Check your connection and try again."));
          setProfileLoadError(true);
        } else {
          const completed = data?.onboarding_completed === true;
          if (completed && launchPage === 'Gardırop') {
            setTab(current => current === 'Ana Sayfa' ? "Gardırop" : current);
          }
          setOnboardingDone(completed);
        }

        setProfileLoading(false);
      });

    return () => { cancelled = true; };
  }, [session?.user.id, profileRetry]);

  const openProfileEditor = async () => {
    if (!session?.user.id || loadingEditProfile) return;

    setLoadingEditProfile(true);
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('answers')
        .eq('user_id', session.user.id)
        .single();

      if (error) throw error;

      setProfileAnswers(
        data?.answers && typeof data.answers === 'object'
          && !Array.isArray(data.answers)
          ? data.answers as OnboardingAnswers
          : {}
      );
      setEditingProfile(true);
    } catch (error: any) {
      showNotice('error', localize("Profil açılamadı", "Could not open your profile"),
        error?.message || 'Lütfen tekrar dene.');
    } finally {
      setLoadingEditProfile(false);
    }
  };

  const saveProfileAnswers = async (answers: OnboardingAnswers) => {
    if (!session?.user.id || savingEditProfile) return;

    setSavingEditProfile(true);
    try {
      const { data, error: readError } = await supabase
        .from('user_profiles')
        .select('answers')
        .eq('user_id', session.user.id)
        .single();

      if (readError) throw readError;

      const current: OnboardingAnswers =
        data?.answers &&
        typeof data.answers === 'object' &&
        !Array.isArray(data.answers)
          ? data.answers as OnboardingAnswers
          : {};

      const updated: OnboardingAnswers = { ...current };

      // Düzenleme ekranı açıldığından beri değişen alanları bul.
      const keys = new Set([
        ...Object.keys(profileAnswers),
        ...Object.keys(answers),
      ]);

      for (const key of keys) {
        if (profileAnswers[key] === answers[key]) continue;

        if (answers[key] === undefined || answers[key] === '') {
          delete updated[key];
        } else {
          updated[key] = answers[key];
        }
      }

      const { error } = await supabase
        .from('user_profiles')
        .update({
          answers: updated,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', session.user.id);

      if (error) throw error;

      setProfileAnswers(updated);
      setEditingProfile(false);
      showNotice('success', localize("PRİZMA İmzan güncellendi", "PRİZMA Signature updated"),
        localize("Tercihlerin başarıyla kaydedildi.", "Your preferences were saved."));
    } catch (error: any) {
      showNotice('error', localize("Değişiklikler kaydedilemedi", "Could not save changes"),
        error?.message || 'Lütfen tekrar dene.');
    } finally {
      setSavingEditProfile(false);
    }
  };

  const finishOnboarding = async (answers: OnboardingAnswers) => {
    if (!session?.user.id || savingOnboarding) return;

    setSavingOnboarding(true);

    try {
      const { error } = await supabase
        .from('user_profiles')
        .upsert({
          user_id: session.user.id,
          onboarding_completed: true,
          answers,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });

      if (error) throw error;

      setOnboardingDone(true);
    } catch (error: any) {
      showNotice('error', 'Cevaplar kaydedilemedi',
        error?.message || 'Lütfen tekrar dene.');
    } finally {
      setSavingOnboarding(false);
    }
  };

  const saveNewPassword = async () => {
    if (Array.from(newPassword).length < 12) {
      showNotice('info', localize('Şifre çok kısa', 'Password too short'),
        localize('En az 12 karakter kullan.', 'Use at least 12 characters.'));
      return;
    }

    if (newPassword !== confirmPassword) {
      showNotice('info', localize("Şifreler uyuşmuyor", "Passwords do not match"),
        localize("İki kutuya aynı şifreyi yaz.", "Enter the same password in both fields."));
      return;
    }

    setSavingPassword(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;

      setNewPassword('');
      setConfirmPassword('');
      setRecoveryMode(false);

      const { error: signOutError } =
        await supabase.auth.signOut();

      showNotice('success', localize("Şifren yenilendi", "Password reset"),
        signOutError
          ? localize("Şifren değiştirildi. Çıkış yapıp yeni şifrenle giriş yap.", "Your password has changed. Sign out and sign back in with your new password.")
          : localize("Yeni şifrenle giriş yapabilirsin.", "You can sign in with your new password."));
    } catch (error: any) {
      showNotice('error', localize("Şifre değiştirilemedi", "Could not change your password"),
        error?.message || 'Lütfen tekrar dene.');
    } finally {
      setSavingPassword(false);
    }
  };

  const goBack = () => setTab(tabHistoryRef.current.pop() ?? 'Ana Sayfa');

  const open = (target: Tab) => {
    if (target === tab) return;
    tabHistoryRef.current.push(tab);
    if (tabHistoryRef.current.length > 30) tabHistoryRef.current.shift();
    setTab(target);
  };

  const comingSoon = () => {
    showNotice('info', localize("PRİZMA hazırlanıyor", "Preparing PRİZMA"),
      localize("Bu özelliği sonraki geliştirme adımlarında aktif edeceğiz.", "This feature is coming in a future update."));
  };

  const deleteAccount = async () => {
    if (deleteBusy) return;
    setDeleteBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('delete-account', {
        body: { confirmation: 'delete-account' },
      });
      if (error || data?.deleted !== true) throw error ?? new Error('Deletion failed');
      await supabase.auth.signOut({ scope: 'local' });
      tabHistoryRef.current = [];
      setTab('Ana Sayfa');
    } catch {
      showNotice('error', localize('Hesap silinemedi', 'Could not delete account'),
        localize('Lütfen tekrar dene.', 'Please try again.'));
    } finally {
      setDeleteVisible(false);
      setDeleteBusy(false);
    }
  };

  const handleLogout = () => {
    setLogoutVisible(true);
  };

  const confirmLogout = async () => {
    if (logoutBusy) return;

    setLogoutBusy(true);

    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        setLogoutVisible(false);
        showNotice(
          'error',
          localize("Çıkış yapılamadı", "Could not sign out"),
          localize("Lütfen tekrar dene.", "Please try again.")
        );
      } else {
        setLogoutVisible(false);
        tabHistoryRef.current = [];
        setTab('Ana Sayfa');
      }
    } catch (error) {
      setLogoutVisible(false);
      showNotice(
        'error',
        localize("Çıkış yapılamadı", "Could not sign out"),
        localize("Lütfen tekrar dene.", "Please try again.")
      );
    } finally {
      setLogoutBusy(false);
    }
  };

  if (authLoading || !languageLoaded) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
      <PrizmaNotice
        bottomOffset={82}
        visible={Boolean(notice)}
        type={notice?.type || 'info'}
        title={notice?.title || ''}
        message={notice?.message || ''}
        onClose={() => setNotice(null)}
      />

        <ActivityIndicator size="large" color={C.lavender} />
        <Text style={styles.loadingText}>
          {languageLoaded ? localize("PRİZMA hazırlanıyor", "Preparing PRİZMA…") : "PRİZMA"}
        </Text>
      </SafeAreaView>
    );
  }

  if (recoveryMode) {
    return (
      <SafeAreaView style={styles.safe}>
      <PrizmaNotice
        bottomOffset={82}
        visible={Boolean(notice)}
        type={notice?.type || 'info'}
        title={notice?.title || ''}
        message={notice?.message || ''}
        onClose={() => setNotice(null)}
      />

        <ScrollView
          contentContainerStyle={styles.resetContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.resetBrand}>PRİZMA </Text>

          <Text style={styles.pageTitle}>{localize("Yeni şifreni oluştur", "Create a new password")}</Text>

          <Text style={styles.pageDescription}>{localize("Şifreni yenilemek için iki alana da yeni şifreni yaz.", "Enter your new password in both fields.")}</Text>

          <TextInput
            style={styles.resetInput}
            placeholder={localize("Yeni şifre (en az 12 karakter)", "New password (at least 12 characters)")}
            placeholderTextColor={C.muted}
            secureTextEntry
            value={newPassword}
            onChangeText={setNewPassword}
            autoComplete="new-password"
          />

          <TextInput
            style={styles.resetInput}
            placeholder={localize("Yeni şifreyi tekrar yaz", "Re-enter your new password")}
            placeholderTextColor={C.muted}
            secureTextEntry
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            autoComplete="new-password"
          />

          <TouchableOpacity
            style={styles.primaryButton}
            disabled={savingPassword}
            onPress={saveNewPassword}
          >
            {savingPassword ? (
              <ActivityIndicator color={C.white} />
            ) : (
              <Text style={styles.primaryButtonText}>{localize("Şifremi Kaydet →", "Save Password →")}</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (profileLoading) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={C.lavender} />
        <Text style={styles.loadingText}>
          {localize("PRİZMA profilin hazırlanıyor", "Preparing your PRİZMA profile…")}
        </Text>
      </SafeAreaView>
    );
  }

  if (profileLoadError) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <Text style={styles.loadingText}>{localize("Profil bilgilerin yüklenemedi.", "Could not load your profile.")}</Text>
        <Text style={styles.loadingText}>{localize("İnternet bağlantını kontrol edip tekrar deneyebilirsin.", "Check your connection and try again.")}</Text>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => setProfileRetry(value => value + 1)}
        >
          <Text style={styles.primaryButtonText}>
            Tekrar Dene 
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (!onboardingDone) {
    return (
      <SafeAreaView style={styles.safe}>
        <PrizmaNotice
          visible={Boolean(notice)}
          type={notice?.type || 'info'}
          title={notice?.title || ''}
          message={notice?.message || ''}
          onClose={() => setNotice(null)}
        />
        <OnboardingScreen onComplete={finishOnboarding} />
        {savingOnboarding && (
          <ActivityIndicator color={C.lavender} />
        )}
      </SafeAreaView>
    );
  }

  if (editingProfile) {
    return (
      <SafeAreaView style={styles.safe}>
        <PrizmaNotice
          visible={Boolean(notice)}
          type={notice?.type || 'info'}
          title={notice?.title || ''}
          message={notice?.message || ''}
          onClose={() => setNotice(null)}
        />
        <OnboardingScreen
          editing
          initialAnswers={profileAnswers}
          saving={savingEditProfile}
          onComplete={saveProfileAnswers}
          onCancel={() => setEditingProfile(false)}
        />
        {savingEditProfile && (
          <ActivityIndicator color={C.lavender} />
        )}
      </SafeAreaView>
    );
  }

  const emailName =
    session.user.email?.split('@')[0] || 'PRİZMA';

  return (
    <SafeAreaView style={styles.safe}>
      <PrizmaConfirm
        visible={deleteVisible}
        title={localize('Hesabın silinsin mi?', 'Delete your account?')}
        message={localize('Hesabın, kayıtlı kombinlerin ve yüklediğin fotoğraflar kalıcı olarak silinir. Bu işlem geri alınamaz.', 'Your account, saved outfits and uploaded photos will be permanently deleted. This cannot be undone.')}
        confirmText={localize('Hesabımı Kalıcı Olarak Sil', 'Permanently Delete My Account')}
        loading={deleteBusy}
        onCancel={() => setDeleteVisible(false)}
        onConfirm={() => { void deleteAccount(); }}
      />
      <PrizmaConfirm
        visible={logoutVisible}
        title={localize("Çıkış yapılsın mı?", "Sign out?")}
        message={localize("PRİZMA hesabından çıkış yapmak istediğine emin misin?", "Are you sure you want to sign out of PRİZMA?")}
        confirmText={localize("Evet, çıkış yap", "Yes, sign out")}
        loading={logoutBusy}
        onCancel={() => setLogoutVisible(false)}
        onConfirm={() => { void confirmLogout(); }}
      />
      <PrizmaNotice
        bottomOffset={82}
        visible={Boolean(notice)}
        type={notice?.type || 'info'}
        title={notice?.title || ''}
        message={notice?.message || ''}
        onClose={() => setNotice(null)}
      />

      <StatusBar
        barStyle="dark-content"
      />

      {/* ÜST MENÜ */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerBrand}
          onPress={() => open('Ana Sayfa')}
        >
          <Text style={styles.brandText}>PRİZMA</Text>

        </TouchableOpacity>

      </View>

      {tab === 'PRİZMA AI' ? (
        <KeyboardAvoidingView style={styles.chatPage} behavior="padding">
          <PrizmaChatScreen userId={session.user.id} recoveredCameraUri={recoveredCameraPurpose==='chat'?recoveredCameraUri:null} onRecoveredCameraHandled={()=>setRecoveredCameraUri(null)} onOutfit={() => open('Gardırop')} onOpenPacking={() => open('Valiz AI')} />
        </KeyboardAvoidingView>
      ) : tab === 'Deneme Fotoğrafım' ? (
        <TryOnProfileScreen userId={session.user.id} onBack={() => open('Sanal Deneme')} recoveredCameraUri={recoveredCameraPurpose === 'person' ? recoveredCameraUri : null} onRecoveredCameraHandled={() => setRecoveredCameraUri(null)} />
      ) : tab === 'Sanal Deneme' ? (
        <HomeTryOnScreen userId={session.user.id} onBack={() => open('Ana Sayfa')} onManagePhoto={() => open('Deneme Fotoğrafım')} recoveredCameraUri={recoveredCameraPurpose === 'garment' ? recoveredCameraUri : null} onRecoveredCameraHandled={() => setRecoveredCameraUri(null)} />
      ) : (
      <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':'height'}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {tab === 'Ana Sayfa' && (
          <PrizmaHomeV2 userId={session.user.id} displayName={typeof session.user.user_metadata?.full_name==='string'?session.user.user_metadata.full_name.split(' ')[0]:''} onOpen={(page)=>open(page)}/>
        )}

        {tab === 'Stil Stüdyosu' && (
          <PrizmaStudio userId={session.user.id} onOpen={(page:PrizmaPage)=>open(page)} onSoon={comingSoon}/>
        )}
        {tab === 'Valiz AI' && <PrizmaPackingScreen userId={session.user.id} onBack={goBack} onOpenWardrobe={() => open('Gardırop')}/>}
        {tab === 'Stil Takvimi' && (
          <PrizmaCalendar userId={session.user.id} onBack={goBack}
            onOpenStudio={()=>open('Kombin Oluştur')}/>
        )}

        {tab === 'Alışveriş' && (
          <ShoppingDecisionScreen
            onBack={() => open('Ana Sayfa')}
            userId={session.user.id}
          />
        )}

        {/* GARDIROP */}
        {(tab === 'Gardırop' || tab === 'Kombin Oluştur') && (
          <WardrobeScreen userId={session.user.id} addTrigger={wardrobeAddTrigger} initialTab={tab === 'Kombin Oluştur' ? 'ai' : 'clothes'} onSetupTryOnPhoto={() => open('Deneme Fotoğrafım')} onOpenTryOn={() => open('Sanal Deneme')} />
        )}

        {/* CİLT ANALİZİ */}
        {tab === 'Cilt Analizi' && (
          <SkinAnalysisScreen userId={session.user.id} />
        )}

        {/* BAKIM KOLEKSİYONUM */}
        {tab === 'Cilt Danışmanı' && (
          <BeautyAdviceScreen userId={session.user.id} initialCategory={beautyCategory} />
        )}

        {tab === 'Bakım Koleksiyonum' && (
          <BeautyCollectionScreen userId={session.user.id} recoveredCameraUri={recoveredCameraPurpose==='collection'?recoveredCameraUri:null} onRecoveredCameraHandled={()=>setRecoveredCameraUri(null)}/>
        )}

        {tab === 'Bakım Rutini' && (
          <RoutineScreen userId={session.user.id} recoveredCameraUri={recoveredCameraPurpose==='routine'?recoveredCameraUri:null} onRecoveredCameraHandled={()=>setRecoveredCameraUri(null)} onAIRequest={() => { setBeautyCategory('skin'); open('Cilt Danışmanı'); }} />
        )}

        {tab === 'Güzellik' && (
          <PrizmaBeautyV2 userId={session.user.id} onOpen={(page:PrizmaPage)=>open(page)} onBeautyCategory={setBeautyCategory}/>
        )}
        {tab === 'Profil' && (
          <PrizmaProfileScreen
            userId={session.user.id}
            email={session.user.email || emailName}
            onEdit={() => { void openProfileEditor(); }}
            onLogout={handleLogout}
            onDeleteAccount={() => setDeleteVisible(true)}
            onOpenChat={() => open('PRİZMA AI')}
            editing={loadingEditProfile}
          />
        )}
      </ScrollView>
      </KeyboardAvoidingView>
      )}

      {tab === 'Gardırop' && !keyboardVisible && (
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={localize("Gardıroba yeni parça ekle", "Add a new item to your wardrobe")}
          onPress={()=>setWardrobeAddTrigger(old=>old+1)}
          style={styles.fixedWardrobeAdd}>
          <Text style={styles.fixedWardrobeAddText}>＋</Text>
        </TouchableOpacity>
      )}

      {/* ALT MENÜ: klavye açıkken sohbet yazma alanına yer bırak */}
      {!keyboardVisible && <View style={styles.tabBar}>
        {tabs.map((item) => {
          const active = tab === item.name || (tab === 'Kombin Oluştur' && item.name === 'Gardırop');
          const isAI = item.name === 'PRİZMA AI';

          return (
            <TouchableOpacity
              key={item.name}
              style={styles.tabItem}
              onPress={() => open(item.name)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <View
                style={[
                  styles.tabIconWrap,
                  active && !isAI && styles.tabIconWrapActive,
                  isAI && styles.aiTabIconWrap,
                ]}
              >
                <PrizmaNavIcon name={item.name as 'Ana Sayfa'|'Gardırop'|'PRİZMA AI'|'Güzellik'|'Profil'} color={active ? C.lavender : C.navy}/>
              </View>

              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  active && styles.tabLabelActive,
                ]}
              >
                {localize(item.name, englishNavigation[item.name] ?? item.name)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
 fixedWardrobeAdd:{position:'absolute',right:18,bottom:103,width:62,height:62,borderRadius:32,backgroundColor:'#69318A',alignItems:'center',justifyContent:'center',zIndex:30,elevation:15},
 fixedWardrobeAddText:{fontSize:35,color:'#FFFFFF',fontWeight:'300',marginTop:-4},
  compactHome: { paddingTop: 7, paddingBottom: 24 },
  compactHomeWelcome: { fontSize: 22, fontWeight: '800', color: C.navy, marginBottom: 3 },
  compactHomeSub: { fontSize: 13, color: '#5C5C78', marginBottom: 18 },
  quickHomeRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 22, gap: 7 },
  quickHomeItem: { flex: 1, alignItems: 'center' },
  quickHomeIconBox: { width: '100%', height: 54, borderRadius: 16, borderWidth: 1, borderColor: '#D7C8F1', backgroundColor: '#EDE5F8', alignItems: 'center', justifyContent: 'center', marginBottom: 6, elevation: 2, shadowColor: C.lavender, shadowOpacity: 0.10, shadowRadius: 5, shadowOffset: {width: 0,height: 2} },
  quickHomeIcon: { fontSize: 27, color: '#5C389E' },
  quickHomeLabel: { fontSize: 10, color: C.navy, fontWeight: '700', textAlign: 'center' },
  compactAIHero: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.lavender, borderRadius: 20, padding: 19, minHeight: 105, marginBottom: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#7958B7', elevation: 3, shadowColor: '#6840A8', shadowOpacity: 0.17, shadowRadius: 11, shadowOffset: {width: 0,height: 5} },
  compactAIOrbOne: { position: 'absolute', width: 210, height: 210, borderRadius: 105, right: -90, top: -116, backgroundColor: '#9B7ACC', opacity: 0.30 },
  compactAIOrbTwo: { position: 'absolute', width: 185, height: 185, borderRadius: 93, left: 105, bottom: -165, backgroundColor: '#45247D', opacity: 0.18 },
  compactAIName: { fontSize: 16, color: C.white, fontWeight: '800', marginBottom: 5 },
  compactAIDesc: { fontSize: 12, color: '#F2EAFB' },
  compactAIArrow: { fontSize: 26, color: C.white, fontWeight: '800' },
  compactHomeListCard: { flexDirection: 'row', alignItems: 'center', minHeight: 76, borderWidth: 1, borderColor: '#E2D8F0', borderRadius: 18, backgroundColor: C.white, padding: 8, marginBottom: 9, gap: 12, elevation: 2, shadowColor: C.navy, shadowOpacity: 0.055, shadowRadius: 6, shadowOffset: {width: 0,height: 2} },
  compactListIcon: { width: 63, height: 61, borderRadius: 13, backgroundColor: '#ECE3F7', alignItems: 'center', justifyContent: 'center' },
  compactListIconText: { fontSize: 29, color: '#5C389E' },
  compactListTitle: { fontSize: 15, fontWeight: '800', color: C.navy, marginBottom: 4 },
  compactListDesc: { fontSize: 11, color: '#5C5C78', lineHeight: 15 },
  compactListArrow: { fontSize: 26, color: '#5B379B' },
  compactBeauty: { paddingTop: 9, paddingBottom: 22 },
  compactBeautyTitle: { fontSize: 23, fontWeight: '800', color: C.navy, marginBottom: 5 },
  compactBeautySub: { color: '#5C5C78', fontSize: 12, marginBottom: 18 },
  beautyCategoryRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  beautyCategory: { flex: 1, minHeight: 73, borderWidth: 1, borderColor: '#CDB8EC', borderRadius: 16, backgroundColor: '#EDE5F8', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, elevation: 2, shadowColor: C.lavender, shadowOpacity: 0.09, shadowRadius: 4, shadowOffset: {width: 0,height: 2} },
  beautyCategoryIcon: { color: '#5C389E', fontSize: 27, marginBottom: 7 },
  beautyCategoryLabel: { color: C.navy, fontSize: 11, fontWeight: '800' },
  compactBeautySection: { fontSize: 16, fontWeight: '800', color: C.navy, marginBottom: 11 },
  beautyToolsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginBottom: 20 },
  beautyTool: { width: '48%', minHeight: 108, borderWidth: 1, borderColor: '#E1D5F2', borderRadius: 17, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', padding: 9, elevation: 2, shadowColor: C.navy, shadowOpacity: 0.055, shadowRadius: 6, shadowOffset: {width: 0,height: 2} },
  beautyToolIcon: { fontSize: 27, color: '#5C389E', marginBottom: 7 },
  beautyToolTitle: { fontSize: 12, color: C.navy, fontWeight: '800', textAlign: 'center' },
  beautyToolDesc: { fontSize: 10, color: '#5C5C78', textAlign: 'center', marginTop: 4 },
  beautyCollectionLink: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#E1D5F2', borderRadius: 16, padding: 15, backgroundColor: C.white },
  beautyCollectionLinkText: { color: C.navy, fontSize: 13, fontWeight: '700' },
  homeModern: {
    paddingTop: 12,
    paddingBottom: 28,
  },
  homeEyebrow: {
    fontSize: 10,
    letterSpacing: 2.2,
    color: '#8C729D',
    fontWeight: '700',
    marginBottom: 8,
  },
  homeHeading: {
    fontSize: 30,
    fontWeight: '800',
    color: '#292138',
    marginBottom: 22,
  },
  homeHero: {
    backgroundColor: '#E8D9F1',
    borderRadius: 24,
    padding: 24,
    minHeight: 235,
    overflow: 'hidden',
    marginBottom: 30,
  },
  homeHeroGlow: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: '#C9A8DF',
    right: -75,
    top: -65,
    opacity: 0.65,
  },
  homeHeroLabel: {
    color: '#704295',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 17,
  },
  homeHeroTitle: {
    fontSize: 27,
    fontWeight: '800',
    color: '#30203D',
    lineHeight: 34,
    maxWidth: 270,
    marginBottom: 10,
  },
  homeHeroDescription: {
    color: '#65536E',
    fontSize: 13,
    lineHeight: 20,
    maxWidth: 260,
    marginBottom: 20,
  },
  homeHeroButton: {
    backgroundColor: '#78529A',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 17,
    alignSelf: 'flex-start',
  },
  homeHeroButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  homeSectionTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#30203D',
    marginBottom: 16,
  },
  homeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  homeTile: {
    width: '48%',
    minHeight: 168,
    backgroundColor: '#F8F3FA',
    borderWidth: 1,
    borderColor: '#E6DBEA',
    borderRadius: 20,
    padding: 16,
  },
  homeTileIcon: {
    color: '#805CA1',
    fontSize: 28,
    marginBottom: 16,
  },
  homeTileTitle: {
    color: '#30203D',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 7,
  },
  homeTileSubtitle: {
    color: '#786A80',
    fontSize: 12,
    lineHeight: 17,
    paddingRight: 8,
  },
  homeTileArrow: {
    position: 'absolute',
    right: 14,
    bottom: 12,
    fontSize: 20,
    color: '#805CA1',
  },

  safe: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'android' ? 4 : 0,
  },

  scroll: {
    flex: 1,
  },
  chatPage: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 15,
    paddingTop: 10,
  },

  loadingScreen: {
    flex: 1,
    backgroundColor: C.navy,
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingText: {
    color: C.lilac,
    marginTop: 20,
    fontSize: 15,
  },

  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'android' ? 20 : 17,
    paddingBottom: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },

  headerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    minHeight: 44,
  },

  brandText: {
    color: C.lavender,
    fontSize: 24,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    letterSpacing: 4,
    fontWeight: '600',
  },

  brandStar: {
    color: C.lavender,
    fontSize: 19,
    marginLeft: 8,
  },

  profileCircle: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: '#F0E8FA',
    justifyContent: 'center',
    alignItems: 'center',
  },

  profileCircleText: {
    color: C.navy,
    fontSize: 23,
  },

  content: {
    paddingHorizontal: 15,
    paddingTop: 12,
    paddingBottom: 45,
  },

  eyebrow: {
    color: '#8C6BAC',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2.1,
    marginBottom: 14,
  },

  greeting: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },

  greetingTitle: {
    color: C.navy,
    fontSize: 36,
    lineHeight: 46,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  italicText: {
    color: '#9272B7',
    fontStyle: 'italic',
  },

  greetingSparkle: {
    color: C.lavender,
    fontSize: 30,
    marginTop: 30,
  },

  introText: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 22,
    marginTop: 14,
    marginBottom: 27,
  },

  editorialHero: {
    backgroundColor: C.navy,
    borderRadius: 26,
    minHeight: 290,
    padding: 23,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },

  heroCircleOne: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: '#373465',
    right: -75,
    top: -90,
    opacity: 0.65,
  },

  heroCircleTwo: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: '#8067A7',
    left: -100,
    bottom: -110,
    opacity: 0.25,
  },

  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  heroBadge: {
    color: C.lilac,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2.4,
  },

  heroSmallStar: {
    color: C.lilac,
    fontSize: 26,
  },

  heroCenter: {
    alignItems: 'center',
    marginVertical: 12,
  },

  heroDecor: {
    color: C.lilac,
    fontSize: 32,
    marginBottom: 8,
  },

  heroMainTitle: {
    color: C.white,
    fontSize: 36,
    lineHeight: 42,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    textAlign: 'center',
  },

  heroItalic: {
    color: C.lilac,
    fontStyle: 'italic',
  },

  heroSubtitle: {
    color: '#D1C7E9',
    fontSize: 12,
    marginTop: 12,
  },

  heroBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  heroExplore: {
    color: C.lilac,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
  },

  heroArrow: {
    color: C.white,
    fontSize: 23,
  },

  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 25,
    marginBottom: 29,
  },

  quickAction: {
    width: '24%',
    alignItems: 'center',
  },

  quickIcon: {
    width: 57,
    height: 57,
    borderRadius: 20,
    backgroundColor: C.pale,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
  },

  quickIconText: {
    color: C.navy,
    fontSize: 27,
  },

  quickLabel: {
    color: C.ink,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },

  aiCard: {
    backgroundColor: '#EEE8F8',
    borderRadius: 23,
    padding: 23,
    marginBottom: 36,
  },

  aiCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },

  aiLabel: {
    color: '#8062A2',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.8,
  },

  aiArrow: {
    color: C.navy,
    fontSize: 22,
  },

  aiTitle: {
    color: C.navy,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 7,
  },

  aiDescription: {
    color: C.muted,
    fontSize: 12,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 19,
  },

  sectionEyebrow: {
    color: '#8D73B0',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 8,
  },

  sectionTitle: {
    color: C.navy,
    fontSize: 27,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  sectionSparkle: {
    color: C.lavender,
    fontSize: 29,
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },

  editorialCard: {
    width: '48%',
    minHeight: 168,
    borderRadius: 22,
    padding: 17,
    justifyContent: 'space-between',
  },

  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  cardIcon: {
    color: C.navy,
    fontSize: 29,
  },

  cardArrow: {
    color: C.navy,
    fontSize: 18,
  },

  cardTitle: {
    color: C.navy,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 7,
  },

  cardDescription: {
    color: '#72718A',
    fontSize: 11,
    lineHeight: 17,
  },

  quoteCard: {
    backgroundColor: C.white,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    padding: 24,
    marginTop: 25,
    alignItems: 'center',
  },

  quoteStar: {
    color: C.lavender,
    fontSize: 27,
    marginBottom: 10,
  },

  quoteTitle: {
    color: C.navy,
    fontSize: 23,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  quoteDescription: {
    color: C.muted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 9,
  },

  pageTitle: {
    color: C.navy,
    fontSize: 32,
    lineHeight: 40,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    marginBottom: 13,
  },

  pageDescription: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 22,
    marginBottom: 27,
  },

  emptyCard: {
    backgroundColor: C.white,
    borderRadius: 27,
    padding: 28,
    minHeight: 320,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },

  emptyIcon: {
    color: C.lavender,
    fontSize: 58,
    marginBottom: 16,
  },

  emptyTitle: {
    color: C.navy,
    fontSize: 21,
    fontWeight: '700',
    textAlign: 'center',
  },

  emptyDescription: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 13,
    marginBottom: 25,
  },

  primaryButton: {
    backgroundColor: C.navy,
    borderRadius: 30,
    minHeight: 52,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },

  primaryButtonText: {
    color: C.white,
    fontSize: 14,
    fontWeight: '700',
  },

  aiFeatureCard: {
    backgroundColor: C.navy,
    borderRadius: 27,
    padding: 28,
    minHeight: 310,
    justifyContent: 'center',
    alignItems: 'center',
  },

  aiFeatureIcon: {
    color: C.lilac,
    fontSize: 55,
    marginBottom: 16,
  },

  aiFeatureTitle: {
    color: C.white,
    fontSize: 23,
    fontWeight: '700',
    textAlign: 'center',
  },

  aiFeatureDescription: {
    color: '#C8BDF1',
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 13,
    marginBottom: 25,
  },

  aiFeatureButton: {
    backgroundColor: C.lilac,
    borderRadius: 25,
    paddingHorizontal: 30,
    paddingVertical: 14,
  },

  aiFeatureButtonText: {
    color: C.navy,
    fontSize: 13,
    fontWeight: '700',
  },

  profileCard: {
    backgroundColor: C.white,
    borderRadius: 25,
    padding: 27,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 18,
  },

  profileAvatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: C.lilac,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },

  profileAvatarText: {
    color: C.navy,
    fontSize: 34,
  },

  profileWelcome: {
    color: C.navy,
    fontSize: 20,
    fontWeight: '700',
  },

  profileEmail: {
    color: C.muted,
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center',
  },

  profileInfoCard: {
    backgroundColor: C.pale,
    borderRadius: 20,
    padding: 23,
    marginBottom: 23,
  },

  profileInfoTitle: {
    color: C.navy,
    fontSize: 16,
    fontWeight: '700',
  },

  profileInfoDescription: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 20,
    marginTop: 9,
  },

  logoutButton: {
    borderWidth: 1,
    borderColor: '#D7C9F4',
    borderRadius: 20,
    padding: 17,
    alignItems: 'center',
  },

  logoutText: {
    color: C.navy,
    fontSize: 14,
    fontWeight: '700',
  },

  tabBar: {
    backgroundColor: C.white,
    borderTopWidth: 1,
    borderTopColor: C.border,
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 6,
    paddingTop: 9,
    paddingBottom: Platform.OS === 'ios' ? 15 : 9,
  },

  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabIconWrap: {
    width: 43,
    height: 37,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabIconWrapActive: {
    backgroundColor: C.lilac,
  },

  aiTabIconWrap: {
    backgroundColor: '#FFFFFF',
    borderColor: 'transparent',
    borderWidth: 0,
    width: 45,
    height: 45,
    borderRadius: 24,
    shadowColor: '#69318A',
    shadowOpacity: 0.36,
    shadowRadius: 8,
    elevation: 7,
  },

  tabIcon: {
    color: '#8A8DA4',
    fontSize: 24,
  },

  tabIconActive: {
    color: C.lavender,
  },

  aiTabIcon: {
    color: C.lavender,
    fontSize: 27,
    fontWeight: '700',
  },

  tabLabel: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5,
  },

  tabLabelActive: {
    color: C.lavender,
    fontWeight: '700',
  },

  resetContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 28,
    gap: 18,
  },

  resetBrand: {
    color: C.navy,
    fontSize: 27,
    fontWeight: '700',
    letterSpacing: 3,
    marginBottom: 18,
  },

  resetInput: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 16,
    fontSize: 15,
    color: C.navy,
  },
});