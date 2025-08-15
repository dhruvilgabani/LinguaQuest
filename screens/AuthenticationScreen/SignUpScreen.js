import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, ScrollView, KeyboardAvoidingView, Platform, StatusBar } from 'react-native';
import { signUpUser } from '../../firebaseConfig'; 
import { StyleSheet } from 'react-native';

const SignUpScreen = ({ navigation }) => {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [pwEval, setPwEval] = useState({
    checks: { length: false, upper: false, lower: false, number: false, symbol: false },
    label: 'Weak',
    score: 0,
  });

  const COMMON_SYMBOLS = /[!@#$%^&*()\-_=+{}\[\]|;:'",.<>/?`~]/;

  
  function evaluatePassword(pw) {
    const checks = {
      length: pw.length >= 5 && pw.length < 15,
      upper: /[A-Z]/.test(pw),
      lower: /[a-z]/.test(pw),
      number: /\d/.test(pw),
      symbol: COMMON_SYMBOLS.test(pw),
    };

    const passCount = Object.values(checks).filter(Boolean).length;
    let label = 'Weak';
    if (passCount >= 3) label = 'Fair';
    if (passCount === 4) label = 'Good';
    if (passCount === 5) label = 'Strong';

  return { checks, label, score: passCount };
  }

  
  const updateField = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  
  const validateForm = () => {
    const { fullName, email, password, confirmPassword } = formData;
    
    if (!fullName.trim()) {
      Alert.alert('Error', 'Please enter your full name');
      return false;
    }
    
    if (!email.trim() || !email.includes('@') || !email.includes('.')) {
      Alert.alert('Error', 'Please enter a valid email address');
      return false;
    }

    
    
    const { checks } = evaluatePassword(password);
    const failed = Object.keys(checks).filter(k => !checks[k]);
    if (failed.length) {
      return Alert.alert('Weak Password', 'Password must be 5–14 characters and include uppercase, lowercase, number, and symbol.'), false;
    }
    
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return false;
    }
    
    return true;
  };

  
  const handleSignUp = async () => {
    if (!validateForm()) return;
    
    setIsLoading(true);
    
    try {
      const { fullName, email, password } = formData;
      const userData = {
        fullName,
        email,
        password,
      };
      
      const result = await signUpUser(userData);
      
      if (result.success) {
        Alert.alert(
          'Success!',
          'Account created successfully! You can now sign in.',
          [
            {
              text: 'OK',
              onPress: () => {
                setFormData({
                  fullName: '',
                  email: '',
                  password: '',
                  confirmPassword: ''
                });
                navigation.navigate('SignIn');
              }
            }
          ]
        );
      } else {
        Alert.alert('Sign Up Failed', result.message || 'Please try again');
      }
    } catch (error) {
      Alert.alert('Error', 'Something went wrong. Please try again.');
    }
    
    setIsLoading(false);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />
      
      <KeyboardAvoidingView 
        style={styles.keyboardView} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView 
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerContainer}>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join us and start your journey</Text>
          </View>

          <View style={styles.formContainer}>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Full Name</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Enter your full name"
                placeholderTextColor="#94a3b8"
                value={formData.fullName}
                onChangeText={v => updateField('fullName', v)}
                autoCapitalize="words"
                autoCorrect={false}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Email Address</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Enter your email"
                placeholderTextColor="#94a3b8"
                value={formData.email}
                onChangeText={v => updateField('email', v)}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Password</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Create a password"
                  placeholderTextColor="#94a3b8"
                  value={formData.password}
                  onChangeText={(v) => {
                    updateField('password', v);
                    setPwEval(evaluatePassword(v));
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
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

            <View style={styles.strengthWrap}>
              <View style={styles.strengthBarBg}>
                <View style={[
                  styles.strengthBarFill,
                  { width: `${(pwEval.score / 5) * 100}%` }
                ]}/>
              </View>
              <Text style={styles.strengthLabel}>Strength: {pwEval.label}</Text>

              <View style={styles.checklist}>
                {[
                  { key: 'length', text: '5–14 characters' },
                  { key: 'upper', text: 'Uppercase letter (A–Z)' },
                  { key: 'lower', text: 'Lowercase letter (a–z)' },
                  { key: 'number', text: 'Number (0–9)' },
                  { key: 'symbol', text: 'Symbol (!@#$...)' },
                ].map(item => (
                  <Text key={item.key} style={[
                    styles.checkItem,
                    { color: pwEval.checks[item.key] ? '#16a34a' : '#64748b' }
                  ]}>
                    {pwEval.checks[item.key] ? '✓ ' : '• '} {item.text}
                  </Text>
                ))}
              </View>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Confirm Password</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Confirm your password"
                  placeholderTextColor="#94a3b8"
                  value={formData.confirmPassword}
                  onChangeText={v => updateField('confirmPassword', v)}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity 
                  style={styles.eyeButton} 
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  <Text style={styles.eyeButtonText}>
                    {showConfirmPassword ? '🙈' : '👁️'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>


          </View>

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                isLoading && styles.disabledButton
              ]}
              onPress={handleSignUp}
              disabled={isLoading}
            >
              <Text style={styles.primaryButtonText}>
                {isLoading ? 'Creating Account...' : 'Create Account'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.secondaryButton}
              onPress={() => navigation.navigate('SignIn')}
            >
              <Text style={styles.secondaryButtonText}>
                Already have an account? <Text style={styles.linkText}>Sign In</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },
  headerContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 32,
    color: '#1e293b',
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
  },
  formContainer: {
    width: '100%',
    marginBottom: 32,
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 16,
    color: '#374151',
    fontWeight: '600',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 12,
    fontSize: 16,
    color: '#1e293b',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  passwordContainer: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
  },
  passwordInput: {
    flex: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingRight: 50,
    borderRadius: 12,
    fontSize: 16,
    color: '#1e293b',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  eyeButton: {
    position: 'absolute',
    right: 16,
    padding: 4,
  },
  eyeButtonText: {
    fontSize: 18,
  },
  buttonContainer: {
    width: '100%',
    marginTop: 8,
  },
  primaryButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#3b82f6',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  disabledButton: {
    backgroundColor: '#9ca3af',
    shadowOpacity: 0.1,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  secondaryButton: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  secondaryButtonText: {
    fontSize: 16,
    color: '#64748b',
  },
  linkText: {
    color: '#3b82f6',
    fontWeight: '600',
  },
  strengthWrap: { 
    marginTop: 10 
  },
  strengthBarBg: { 
    height: 8, 
    borderRadius: 8, 
    backgroundColor: '#e2e8f0', 
    overflow: 'hidden' 
  },
  strengthBarFill: { 
    height: 8, 
    borderRadius: 8, 
    backgroundColor: '#3b82f6' 
  },
  strengthLabel: { 
    marginTop: 8, 
    color: '#334155', 
    fontWeight: '600' 
  },
  checklist: { 
    marginTop: 8, 
    gap: 4 
  },
  checkItem: { 
    fontSize: 13 
  },
});

export default SignUpScreen;