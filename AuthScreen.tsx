import { localize, setLanguage, useLanguage } from './language';
import React, { useEffect, useRef, useState } from 'react';
import * as ExpoLinking from 'expo-linking';
import {
  SafeAreaView,
  Linking,
  Keyboard,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Image,
} from 'react-native';
import { supabase } from './supabase';

type ScreenMode = 'welcome' | 'login' | 'register' | 'reset';

const COLORS = {
  navy: '#101B42',
  navyLight: '#243469',
  lavender: '#BDA6FA',
  lavenderLight: '#E6DBFF',
  white: '#F8F6FF',
  muted: '#C9C4E2',
  border: 'rgba(230,219,255,0.38)',
};

export default function AuthScreen() {
  const language = useLanguage();
  const [mode, setMode] = useState<ScreenMode>('welcome');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [keyboardOpen,setKeyboardOpen]=useState(false);
  const scrollRef=useRef<any>(null);
  useEffect(()=>{const show=Keyboard.addListener('keyboardDidShow',()=>setKeyboardOpen(true));const hide=Keyboard.addListener('keyboardDidHide',()=>setKeyboardOpen(false));return ()=>{show.remove();hide.remove();};},[]);
  const keepVisible=()=>{setTimeout(()=>scrollRef.current?.scrollToEnd({animated:true}),140);};

  const changeMode = (nextMode: ScreenMode) => {
    setMode(nextMode);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
  };

  const handleSubmit = async () => {
    const cleanEmail = email.trim();

    if (!cleanEmail || !password) {
      Alert.alert(
        localize("Eksik bilgi", "Missing information"),
        localize("Lütfen e-posta adresini ve şifreni gir.", "Enter your email address and password.")
      );
      return;
    }

    if (mode === 'register') {
      if (Array.from(password).length < 12) {
        Alert.alert(
          localize("Şifre çok kısa", "Password too short"),
          localize("Şifren en az 12 karakter olmalı.", "Use at least 12 characters.")
        );
        return;
      }

      if (password !== confirmPassword) {
        Alert.alert(
          localize("Şifreler uyuşmuyor", "Passwords do not match"),
          localize("Lütfen şifrelerini kontrol et.", "Check both passwords.")
        );
        return;
      }
    }

    setLoading(true);

    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
        });

        if (error) throw error;

        if (!data.session) {
          Alert.alert(
            localize("E-postanı kontrol et 💌", "Check your email"),
            localize("Kaydını tamamlamak için e-postana gelen doğrulama bağlantısına tıkla.", "Open the verification link in your email to finish signing up.")
          );
        }
      }
    } catch (error: any) {
      Alert.alert(
        localize("İşlem tamamlanamadı", "Unable to continue"),
        error?.message || localize("Lütfen tekrar dene.", "Please try again.")
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin=async()=>{
    if(loading)return;
    setLoading(true);
    try{
      const redirectTo=ExpoLinking.createURL('auth/callback');
      if (__DEV__) console.info('PRİZMA Google redirect URL:', redirectTo);
      const {data,error}=await supabase.auth.signInWithOAuth({
        provider:'google',options:{redirectTo,skipBrowserRedirect:true},
      });
      if(error)throw error;
      if(!data?.url)throw new Error('Google giriş bağlantısı oluşturulamadı.');
      await Linking.openURL(data.url);
    }catch(error:any){
      Alert.alert(localize("Google girişi açılamadı", "Unable to open Google sign-in"),error?.message||localize("Google bağlantısı kontrol edilmeli.", "Check your Google connection."));
    }finally{setLoading(false);}
  };
  useEffect(()=>{
    const process=async(url:string)=>{
      if(!url.includes('auth/callback'))return;
      try{
        const code=new URL(url).searchParams.get('code');
        if(code){const {error}=await supabase.auth.exchangeCodeForSession(code);if(error)throw error;return;}
        const hash=url.split('#')[1]||'';
        const params=new URLSearchParams(hash);
        const access_token=params.get('access_token'),refresh_token=params.get('refresh_token');
        if(access_token&&refresh_token){const {error}=await supabase.auth.setSession({access_token,refresh_token});if(error)throw error;}
      }catch(error:any){Alert.alert(localize("Google oturumu açılamadı", "Unable to sign in with Google"),error?.message||localize("Tekrar deneyebilirsin.", "Please try again."));}
    };
    const subscription=Linking.addEventListener('url',event=>{void process(event.url);});
    void Linking.getInitialURL().then(url=>{if(url)void process(url);});
    return ()=>subscription.remove();
  },[]);

  const handleResetPassword = async () => {
    const cleanEmail = email.trim();

    if (!cleanEmail) {
      Alert.alert(
        localize("E-posta gerekli", "Email required"),
        localize("Şifre sıfırlama bağlantısını gönderebilmemiz için e-posta adresini gir.", "Enter your email address to receive a reset link.")
      );
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        cleanEmail,
        {
          redirectTo: 'prizma://reset-password',
        }
      );

      if (error) throw error;

      Alert.alert(
        localize("E-postanı kontrol et 💌", "Check your email"),
        localize("Bu adrese kayıtlı bir hesap varsa şifre sıfırlama bağlantısı gönderilecektir.", "If an account exists for this address, you’ll receive a reset link.")
      );

      changeMode('login');
    } catch (error: any) {
      Alert.alert(
        localize("İşlem tamamlanamadı", "Unable to continue"),
        error?.message || localize("Lütfen tekrar dene.", "Please try again.")
      );
    } finally {
      setLoading(false);
    }
  };

  const isWelcome = mode === 'welcome';
  const isLogin = mode === 'login';
  const isRegister = mode === 'register';
  const isReset = mode === 'reset';

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar
        barStyle="light-content"
      />

      {/* Işıklı PRİZMA arka planı */}
      <Image
        source={require('./assets/prizma-background.png')}
        style={styles.backgroundImage}
        resizeMode="cover"
      />

      <View
        pointerEvents="none"
        style={styles.backgroundShade}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          ref={scrollRef}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            isWelcome && styles.welcomeContent,
            !isWelcome && styles.formContent,
          ]}
          showsVerticalScrollIndicator={false}
        >
          {!isWelcome && (
            <TouchableOpacity
              style={styles.backButton}
              onPress={() =>
                changeMode(isReset ? 'login' : 'welcome')
              }
            >
              <Text style={styles.backText}>{localize("‹  Geri", "‹ Back")}</Text>
            </TouchableOpacity>
          )}

          {/* Gerçek kristal PRİZMA logosu */}
          <View
            style={[
              styles.brandSection,
              !isWelcome && styles.brandSectionCompact,
                keyboardOpen && styles.brandSectionKeyboard,
            ]}
          >
            <Image
              source={require('./assets/prizma-logo.png')}
              style={[
                styles.brandLogo,
                !isWelcome && styles.brandLogoCompact,
                keyboardOpen && styles.brandLogoKeyboard,
              ]}
              resizeMode="contain"
              accessible
              accessibilityLabel={localize("PRİZMA kristal logosu", "PRİZMA crystal logo")}
            />
          </View>

          <View style={{flexDirection: 'row', alignItems: 'center'}}>
            <Text style={styles.backText}>{localize('Dil', 'Language')}</Text>
            {(['tr', 'en'] as const).map(option => (
              <TouchableOpacity key={option} accessibilityRole="button"
                accessibilityState={{selected: language === option}}
                onPress={() => setLanguage(option)} style={{padding: 12}}>
                <Text style={[styles.backText, language === option && {fontWeight: 'bold', textDecorationLine: 'underline'}]}>
                  {option === 'tr' ? 'Türkçe' : 'English'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {isWelcome ? (
            <View style={styles.welcomeActions}>
              <Text style={styles.welcomeDescription}>{localize("Stilini keşfet. Güzelliğini yansıt.", "Discover your style. Express your beauty.")}</Text>

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => changeMode('login')}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryButtonText}>{localize("Giriş Yap", "Sign in")}</Text>

                <Text style={styles.primaryArrow}>→</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.outlineButton}
                onPress={() => changeMode('register')}
                activeOpacity={0.85}
              >
                <Text style={styles.outlineButtonText}>{localize("Hesap Oluştur", "Create account")}</Text>
              </TouchableOpacity>

              <Text style={styles.legalText}>
                {localize("Devam ederek Kullanım Şartları'nı ve Gizlilik Politikası'nı kabul etmiş olursun.", "By continuing, you agree to the Terms of Use and Privacy Policy.")}
              </Text>
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.formTitle}>
                {isReset
                  ? localize("Şifreni yenile", "Reset your password")
                  : isLogin
                    ? localize("Tekrar hoş geldin", "Welcome back")
                    : localize("Aramıza katıl", "Join PRİZMA")}
              </Text>

              <Text style={styles.formSubtitle}>
                {isReset
                  ? localize("E-posta adresine şifre sıfırlama bağlantısı gönderelim.", "We’ll email you a password reset link.")
                  : isLogin
                    ? localize("Stil ve güzellik dünyan seni bekliyor.", "Your style and beauty space is waiting.")
                    : localize("PRİZMA yolculuğun burada başlıyor.", "Your PRİZMA journey starts here.")}
              </Text>

              <Text style={styles.inputLabel}>{localize("E-posta adresi", "Email address")}</Text>

              <TextInput
                style={styles.input}
                placeholder="ornek@email.com"
                placeholderTextColor="#AAA6C6"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                editable={!loading}
              />

              {!isReset && (
                <>
                  <Text style={styles.inputLabel}>{localize("Şifre", "Password")}</Text>

                  <View style={styles.passwordContainer}>
                    <TextInput
                      style={styles.passwordInput}
                      placeholder={
                        isRegister
                          ? localize("En az 12 karakter", "At least 12 characters")
                          : localize("Şifreni gir", "Enter your password")
                      }
                      placeholderTextColor="#AAA6C6"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      autoComplete={
                        isLogin
                          ? 'current-password'
                          : 'new-password'
                      }
                      editable={!loading}
                    />

                    <TouchableOpacity
                      style={styles.eyeButton}
                      onPress={() =>
                        setShowPassword(!showPassword)
                      }
                    >
                      <Text style={styles.eyeText}>
                        {showPassword ? localize("Gizle", "Hide") : localize("Göster", "Show")}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {isRegister && (
                    <>
                      <Text style={styles.inputLabel}>{localize("Şifre tekrar", "Confirm password")}</Text>

                      <TextInput
                        style={styles.input}
                        placeholder={localize("Şifreni tekrar gir", "Re-enter your password")}
                        placeholderTextColor="#AAA6C6"
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        onFocus={keepVisible}
                        secureTextEntry={!showPassword}
                        autoComplete="new-password"
                        editable={!loading}
                      />
                    </>
                  )}

                  {isLogin && (
                    <TouchableOpacity
                      style={styles.forgotButton}
                      onPress={() => changeMode('reset')}
                    >
                      <Text style={styles.forgotText}>
                        {localize("Şifremi unuttum", "Forgot password?")}
                      </Text>
                    </TouchableOpacity>
                  )}
                </>
              )}

              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  styles.submitButton,
                ]}
                onPress={
                  isReset
                    ? handleResetPassword
                    : handleSubmit
                }
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.navy} />
                ) : (
                  <>
                    <Text style={styles.primaryButtonText}>
                      {isReset
                        ? localize("Bağlantı Gönder", "Send link")
                        : isLogin
                          ? localize("Giriş Yap", "Sign in")
                          : localize("Hesap Oluştur", "Create account")}
                    </Text>

                    <Text style={styles.primaryArrow}>→</Text>
                  </>
                )}
              </TouchableOpacity>

              {!isReset&&<TouchableOpacity style={styles.googleButton} disabled={loading} onPress={()=>{void handleGoogleLogin();}} accessibilityRole="button">
                <Text style={styles.googleGlyph}>G</Text><Text style={styles.googleButtonLabel}>{localize("Google ile Devam Et", "Continue with Google")}</Text>
              </TouchableOpacity>}
              <TouchableOpacity
                style={styles.switchButton}
                onPress={() =>
                  changeMode(
                    isReset
                      ? 'login'
                      : isLogin
                        ? 'register'
                        : 'login'
                  )
                }
                disabled={loading}
              >
                <Text style={styles.switchText}>
                  {isReset
                    ? localize("← Giriş ekranına dön", "← Back to sign in")
                    : isLogin
                      ? localize("Hesabın yok mu? ", "New here? ")
                      : localize("Zaten hesabın var mı? ", "Already have an account? ")}

                  {!isReset && (
                    <Text style={styles.switchHighlight}>
                      {isLogin
                        ? localize("Hesap oluştur", "Create account")
                        : localize("Giriş yap", "Sign in")}
                    </Text>
                  )}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  formContent:{justifyContent:'flex-start',paddingTop:12,paddingBottom:180},
  brandSectionKeyboard:{marginBottom:8,marginTop:0},brandLogoKeyboard:{height:75},
  googleButton:{marginTop:15,minHeight:54,borderWidth:1,borderColor:'#D8D6DC',borderRadius:26,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center',flexDirection:'row',gap:13},
  googleGlyph:{fontSize:21,fontWeight:'800',color:'#4285F4'},googleButtonLabel:{fontSize:14,color:'#242124',fontWeight:'700'},
  flex: {
    flex: 1,
  },

  safe: {
    flex: 1,
    backgroundColor: COLORS.navy,
  },

  backgroundImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },

  backgroundShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(7, 13, 38, 0.20)',
  },

  content: {
    flexGrow: 1,
    paddingHorizontal: 30,
    paddingVertical: 35,
    justifyContent: 'center',
  },

  welcomeContent: {
    justifyContent: 'space-between',
    paddingTop: 55,
    paddingBottom: 30,
  },

  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    marginBottom: 28,
  },

  backText: {
    color: COLORS.lavenderLight,
    fontSize: 16,
  },

  brandSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 30,
  },

  brandSectionCompact: {
    marginTop: 0,
    marginBottom: 35,
  },

  brandLogo: {
    width: '100%',
    height: 350,
    maxWidth: 360,
  },

  brandLogoCompact: {
    height: 215,
    maxWidth: 245,
  },

  welcomeActions: {
    width: '100%',
    marginTop: 24,
  },

  welcomeDescription: {
    color: COLORS.lavenderLight,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 26,
    letterSpacing: 0.4,
  },

  primaryButton: {
    backgroundColor: COLORS.lavenderLight,
    borderRadius: 30,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    paddingHorizontal: 24,
    position: 'relative',
  },

  primaryButtonText: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },

  primaryArrow: {
    position: 'absolute',
    right: 24,
    color: COLORS.navy,
    fontSize: 22,
  },

  outlineButton: {
    borderWidth: 1,
    borderColor: COLORS.lavenderLight,
    borderRadius: 30,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    backgroundColor: 'rgba(8,14,40,0.55)',
  },

  outlineButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '600',
  },

  legalText: {
    color: COLORS.muted,
    fontSize: 10,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 35,
  },

  form: {
    width: '100%',
    paddingBottom: 35,
  },

  formTitle: {
    color: COLORS.white,
    fontSize: 29,
    fontWeight: '600',
    marginBottom: 9,
  },

  formSubtitle: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 21,
    marginBottom: 32,
  },

  inputLabel: {
    color: COLORS.lavenderLight,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 10,
  },

  input: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: COLORS.white,
    fontSize: 14,
    paddingHorizontal: 18,
    marginBottom: 22,
  },

  passwordContainer: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.06)',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
  },

  passwordInput: {
    flex: 1,
    color: COLORS.white,
    fontSize: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },

  eyeButton: {
    paddingHorizontal: 15,
    paddingVertical: 15,
  },

  eyeText: {
    color: COLORS.lavender,
    fontSize: 12,
    fontWeight: '600',
  },

  forgotButton: {
    alignSelf: 'flex-end',
    marginTop: -7,
    marginBottom: 25,
    paddingVertical: 5,
  },

  forgotText: {
    color: COLORS.lavender,
    fontSize: 13,
    fontWeight: '600',
  },

  submitButton: {
    marginTop: 8,
  },

  switchButton: {
    alignItems: 'center',
    paddingVertical: 24,
  },

  switchText: {
    color: COLORS.muted,
    fontSize: 13,
    textAlign: 'center',
  },

  switchHighlight: {
    color: COLORS.lavender,
    fontWeight: '700',
  },
});