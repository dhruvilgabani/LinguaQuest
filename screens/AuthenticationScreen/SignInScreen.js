import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity, Alert,
  KeyboardAvoidingView, Platform, ScrollView, StatusBar
} from 'react-native';
import { useFocusEffect, CommonActions } from '@react-navigation/native';
import { signInUser, auth, db } from '../../firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';
import { sendPasswordResetEmail } from 'firebase/auth';

const SignInScreen = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  
  useFocusEffect(
    useCallback(() => {
      setIsLoading(false);
      return () => {};
    }, [])
  );


  
  const toHomeScreen = (tabName) =>
    CommonActions.reset({
      index: 0,
      routes: [{ name: 'Main', params: { screen: tabName } }],
    });

  
  const toAdminScreen = () =>
    CommonActions.reset({
      index: 0,
      routes: [{ name: 'Admin' }],
    });

  
  const handleSignIn = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    if (!email.includes('@')) {
      Alert.alert('Error', 'Please enter a valid email address');
      return;
    }

    setIsLoading(true);

    try {
      const result = await signInUser(email.trim(), password);
      if (!result.success) {
        Alert.alert('Sign In Failed', result.message || 'Please try again.');
        return;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) {
        Alert.alert('Error', 'Authentication failed. Please try again.');
        return;
      }

      const snap = await getDoc(doc(db, 'users', uid));
      if (!snap.exists()) {
        Alert.alert('Profile Missing', 'User profile not found. Please contact Dhruvil.');
        return;
      }

      const userData = snap.data();
      const role = userData?.role || 'user';
      const status = userData?.status || 'active';

      if (status !== 'active') {
        Alert.alert(
          'Account Inactive',
          'Your account has been locked. Please contact Dhruvil for assistance.',
          [{ text: 'OK' }]
        );
        return;
      }

      if (role === 'admin') {
        navigation.dispatch(toAdminScreen());
      } else {
        navigation.dispatch(toHomeScreen('Home'));
      }
    } catch (e) {
      Alert.alert('Error', 'Unable to sign in at the moment. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  
  const handleForgotPassword = async () => {
    if (!email || !email.includes('@')) {
      Alert.alert('Error', 'Please enter your email address above to reset your password.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      Alert.alert(
        'Success',
        'If this email is registered, a password reset link has been sent. Please check your inbox.'
      );
    } catch (error) {
      Alert.alert('Error', error.message);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="dark-content" backgroundColor="#e3ecfc" />

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerSection}>
          <View style={styles.headerContainer}>
            <Text style={styles.title}>Welcome Back!</Text>
            <Text style={styles.subtitle}>Sign in to continue your vocabulary journey</Text>
          </View>
        </View>

        <View style={styles.formSection}>
          <View style={styles.formContainer}>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Email</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Enter your email"
                placeholderTextColor="#9ca3af"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Password</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Enter your password"
                  placeholderTextColor="#9ca3af"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  returnKeyType="done"
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowPassword(!showPassword)}
                >
                  <Text style={styles.eyeButtonText}>
                    {showPassword ? '🙈' : '👁️'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={styles.forgotPasswordContainer}
              onPress={handleForgotPassword}
            >
              <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.buttonSection}>
          <TouchableOpacity
            style={[styles.primaryButton, isLoading && styles.disabledButton]}
            onPress={handleSignIn}
            disabled={isLoading}
          >
            <Text style={styles.primaryButtonText}>
              {isLoading ? 'Signing In...' : 'Sign In'}
            </Text>
          </TouchableOpacity>

          <View style={styles.dividerContainer}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.divider} />
          </View>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() =>
              navigation.reset({ index: 0, routes: [{ name: 'SignUp' }] })
            }
          >
            <Text style={styles.secondaryButtonText}>Create New Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default SignInScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#e3ecfc' },
  scrollContainer: { flexGrow: 1, paddingHorizontal: 24, paddingVertical: 20 },

  headerSection: { flex: 2, justifyContent: 'center', minHeight: 200 },
  formSection: { flex: 2, justifyContent: 'center', minHeight: 250 },
  buttonSection: { flex: 1, justifyContent: 'flex-end', minHeight: 180, paddingBottom: 40 },

  headerContainer: { alignItems: 'center' },
  title: { fontSize: 32, color: '#252850', fontWeight: 'bold', letterSpacing: 1, marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#4a4f71', textAlign: 'center', maxWidth: 280 },

  formContainer: { width: '100%' },
  inputContainer: { marginBottom: 20 },
  inputLabel: { fontSize: 16, color: '#252850', fontWeight: '600', marginBottom: 8 },
  textInput: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    fontSize: 16,
    color: '#252850',
    borderWidth: 1,
    borderColor: '#e1e5e9',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },

  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e1e5e9',
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  passwordInput: {
    flex: 1,
    fontSize: 16,
    color: '#252850',
    paddingVertical: 14,
  },
  eyeButton: { paddingHorizontal: 8 },
  eyeButtonText: { fontSize: 18 },

  forgotPasswordContainer: { alignItems: 'flex-end', marginTop: 8 },
  forgotPasswordText: { color: '#4f8cff', fontSize: 14, fontWeight: '600' },

  primaryButton: {
    backgroundColor: '#4f8cff',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 20,
    elevation: 2,
    shadowColor: '#4f8cff',
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  disabledButton: { backgroundColor: '#9ca3af', elevation: 0, shadowOpacity: 0 },
  primaryButtonText: { color: '#fff', fontSize: 18, fontWeight: 'bold', letterSpacing: 1 },

  dividerContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  divider: { flex: 1, height: 1, backgroundColor: '#d1d5db' },
  dividerText: { marginHorizontal: 16, color: '#6b7280', fontSize: 14, fontWeight: '500' },

  secondaryButton: {
    backgroundColor: '#fff',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#4f8cff',
  },
  secondaryButtonText: { color: '#4f8cff', fontSize: 18, fontWeight: 'bold', letterSpacing: 1 },
});