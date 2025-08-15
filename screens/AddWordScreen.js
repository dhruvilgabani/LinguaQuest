import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';

const getCategoryColor = (category) => {
  switch (category?.toLowerCase()) {
    case 'general': return { backgroundColor: '#dbeafe', textColor: '#1e40af' };
    case 'academic': return { backgroundColor: '#fef3c7', textColor: '#b45309' };
    case 'business': return { backgroundColor: '#d1fae5', textColor: '#047857' };
    case 'technology': return { backgroundColor: '#e0e7ff', textColor: '#5b21b6' };
    case 'science': return { backgroundColor: '#fce7f3', textColor: '#be185d' };
    case 'arts': return { backgroundColor: '#fed7d7', textColor: '#c53030' };
    case 'literature': return { backgroundColor: '#e6fffa', textColor: '#2d3748' };
    case 'medical': return { backgroundColor: '#f0fff4', textColor: '#22543d' };
    default: return { backgroundColor: '#f3f4f6', textColor: '#6b7280' };
  }
};

const categories = [
  'General', 'Academic', 'Business', 'Technology',
  'Science', 'Arts', 'Literature', 'Medical',
];

const AddWordsScreen = ({ navigation }) => {
  const [word, setWord] = useState('');
  const [definition, setDefinition] = useState('');
  const [category, setCategory] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const validateInputs = () => {
    if (!word.trim()) {
      Alert.alert('Validation Error', 'Please enter a word', [{ text: 'OK' }]);
      return false;
    }
    if (!definition.trim()) {
      Alert.alert('Validation Error', 'Please enter a definition', [{ text: 'OK' }]);
      return false;
    }
    if (word.trim().length < 2) {
      Alert.alert('Validation Error', 'Word must be at least 2 characters long', [{ text: 'OK' }]);
      return false;
    }
    if (definition.trim().length < 5) {
      Alert.alert('Validation Error', 'Definition must be at least 5 characters long', [{ text: 'OK' }]);
      return false;
    }
    return true; // category is optional now
  };

  const handleAddWord = async () => {
    if (!validateInputs()) return;
    setIsLoading(true);

    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Authentication Error', 'You must be logged in to add words', [{ text: 'OK' }]);
        setIsLoading(false);
        return;
      }

      const wordData = {
        word: word.trim().toLowerCase(),
        definition: definition.trim(),
        category: category || null, // optional
        userId: user.uid,
        status: 1,
        isFavorite: false,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      };

      await addDoc(collection(db, 'users', user.uid, 'card_added'), wordData);

      setWord('');
      setDefinition('');
      setCategory('');

      Alert.alert(
        'Success!',
        `"${wordData.word}" has been added to your vocabulary collection.`,
        [
          { text: 'Add Another', style: 'default' },
          { text: 'View Collection', style: 'default', onPress: () => navigation.navigate('Flashcard') },
        ]
      );
    } catch (error) {
      console.error('Error adding word:', error);
      Alert.alert(
        'Error',
        'Failed to add word. Please check your internet connection and try again.',
        [{ text: 'Retry', onPress: () => handleAddWord() }, { text: 'Cancel' }]
      );
    } finally {
      setIsLoading(false);
    }
  };

  const getCharacterCount = (text, max) => (
    <Text style={styles.characterCount}>{text.length}/{max}</Text>
  );

  const renderCategorySelector = () => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Category (Optional)</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
        {categories.map((cat) => {
          const { backgroundColor, textColor } = getCategoryColor(cat);
          const selected = category === cat;
          return (
            <TouchableOpacity
              key={cat}
              onPress={() => setCategory(selected ? '' : cat)}
              activeOpacity={0.8}
              style={[
                styles.chip,
                { backgroundColor: selected ? textColor : backgroundColor, borderColor: textColor }
              ]}
            >
              <Text style={[styles.chipText, { color: selected ? '#ffffff' : textColor }]}>{cat}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      
      {/* Header */}
      <View style={styles.simpleHeader}>
        <View style={{ width: 40 }} />
        <Text style={styles.headerTitle}>Add New Word</Text>
        <View style={{ width: 40 }} /> 
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView 
          showsVerticalScrollIndicator={false} 
          contentContainerStyle={styles.scrollContent} 
          keyboardShouldPersistTaps="handled"
        >
          {/* Word */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Word</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., serendipity"
              placeholderTextColor="#9ca3af"
              value={word}
              onChangeText={setWord}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={50}
            />
            <View style={styles.inputFooter}>{getCharacterCount(word, 50)}</View>
          </View>

          {/* Definition */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Definition</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              placeholder="Write a clear, concise definition..."
              placeholderTextColor="#9ca3af"
              value={definition}
              onChangeText={setDefinition}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              maxLength={500}
            />
            <View style={styles.inputFooter}>{getCharacterCount(definition, 500)}</View>
          </View>

          {renderCategorySelector()}
          
          <View style={{ height: 120 }} />
        </ScrollView>

        <View style={styles.bottomBar}>
          <Text style={styles.summaryText}>
            Ready to add "{word || 'your word'}"{category ? ` to ${category}` : ''}
          </Text>
          <TouchableOpacity
            style={[styles.primaryBtn, (!word.trim() || !definition.trim() || isLoading) && styles.primaryBtnDisabled]}
            onPress={handleAddWord}
            disabled={!word.trim() || !definition.trim() || isLoading}
            activeOpacity={0.85}
          >
            {isLoading ? (
              <>
                <ActivityIndicator size="small" color="#ffffff" />
                <Text style={styles.primaryBtnText}>Adding...</Text>
              </>
            ) : (
              <>
                <Ionicons name="add-circle" size={20} color="#ffffff" />
                <Text style={styles.primaryBtnText}>Add to Vocabulary</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  simpleHeader: {
    height: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', backgroundColor: '#ffffff',
    borderBottomWidth: 1, borderBottomColor: '#e5e7eb',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  scrollContent: { padding: 16, paddingBottom: 20 },
  card: {
    backgroundColor: '#ffffff', borderRadius: 12, padding: 14, marginBottom: 14,
    borderWidth: 1, borderColor: '#e5e7eb',
  },
  cardTitle: { fontSize: 14, color: '#374151', fontWeight: '700', marginBottom: 10 },
  input: {
    backgroundColor: '#ffffff', borderWidth: 1.5, borderColor: '#e5e7eb',
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: '#111827',
  },
  multiline: { height: 120, paddingTop: 12 },
  inputFooter: { marginTop: 6, alignItems: 'flex-end' },
  characterCount: { fontSize: 12, color: '#9ca3af', fontWeight: '500' },
  categoryRow: { paddingVertical: 6 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18,
    borderWidth: 1.5, marginRight: 10, flexDirection: 'row', alignItems: 'center',
  },
  chipText: { fontSize: 13, fontWeight: '700' },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 100, // Increased for tab bar
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },

  summaryText: { fontSize: 13, color: '#6b7280', textAlign: 'center', marginBottom: 10 },
  primaryBtn: {
    backgroundColor: '#6366f1', borderRadius: 12, height: 52, alignItems: 'center',
    justifyContent: 'center', flexDirection: 'row', gap: 8,
  },
  primaryBtnDisabled: { backgroundColor: '#9ca3af' },
  primaryBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
});
export default AddWordsScreen;