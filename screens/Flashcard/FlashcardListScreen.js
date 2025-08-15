import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  SafeAreaView,
  TextInput,
  FlatList,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { collection, query, where, onSnapshot, doc, deleteDoc } from 'firebase/firestore';
import { auth, db } from '..//..//firebaseConfig';

const getStatusColor = (status) => {
  switch (status) {
    case 1: // New
    case 'new': return '#ef4444';
    case 2: // Reviewing
    case 'reviewing': return '#f59e0b';
    case 3: // Learned
    case 'learned': return '#10b981';
    default: return '#6b7280';
  }
};

// Get icon name for card status (new, reviewing, learned)
const getStatusIcon = (status) => {
  switch (status) {
    case 1: case 'new': return 'add-circle';
    case 2: case 'reviewing': return 'refresh-circle';
    case 3: case 'learned': return 'checkmark-circle';
    default: return 'help-circle';
  }
};

// Get color mapping for card category
const getCategoryColor = (category) => {
  switch (category?.toLowerCase()) {
    case 'general': 
      return { backgroundColor: '#dbeafe', textColor: '#1e40af' }; // Blue
    case 'academic': 
      return { backgroundColor: '#fef3c7', textColor: '#b45309' }; // Amber
    case 'business': 
      return { backgroundColor: '#d1fae5', textColor: '#047857' }; // Emerald
    case 'technology': 
      return { backgroundColor: '#e0e7ff', textColor: '#5b21b6' }; // Indigo
    case 'science': 
      return { backgroundColor: '#fce7f3', textColor: '#be185d' }; // Pink
    case 'arts': 
      return { backgroundColor: '#fed7d7', textColor: '#c53030' }; // Red
    case 'literature': 
      return { backgroundColor: '#e6fffa', textColor: '#2d3748' }; // Teal
    case 'medical': 
      return { backgroundColor: '#f0fff4', textColor: '#22543d' }; // Green
    default: 
      return { backgroundColor: '#f3f4f6', textColor: '#6b7280' }; // Gray
  }
};

// Modal for choosing quiz type (multiple choice or pronunciation)
const QuizOptionsModal = ({ visible, onClose, selectedWords, navigation, onClearSelection }) => {
  const navigateToQuiz = (quizType) => {
    onClose();
    
    if (quizType === 'multiple-choice') {
      // Navigate to Multiple Choice with selected words
      // Need to navigate to the Quiz tab first, then to the specific screen
      navigation.navigate('Quiz', { 
        screen: 'MultipleChoiceQuiz',
        params: {
          selectedWords: selectedWords,
          customWords: selectedWords // Pass as custom words for the quiz
        }
      });
    } else if (quizType === 'pronunciation') {
      // Navigate to Pronunciation with selected words
      // Need to navigate to the Quiz tab first, then to the specific screen
      navigation.navigate('Quiz', { 
        screen: 'PronunciationQuiz',
        params: {
          selectedWords: selectedWords,
          customWords: selectedWords // Pass as custom words for pronunciation practice
        }
      });
    }
    
    onClearSelection(); // Clear the selection after navigation
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Choose Quiz Type</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#6b7280" />
            </TouchableOpacity>
          </View>
          
          <Text style={styles.modalSubtitle}>
            {selectedWords.length} word{selectedWords.length > 1 ? 's' : ''} selected
          </Text>

          <View style={styles.quizOptions}>
            <TouchableOpacity 
              style={styles.quizOptionCard}
              onPress={() => navigateToQuiz('multiple-choice')}
              activeOpacity={0.7}
            >
              <View style={styles.quizOptionIcon}>
                <Ionicons name="help-circle" size={32} color="#3b82f6" />
              </View>
              <Text style={styles.quizOptionTitle}>Multiple Choice</Text>
              <Text style={styles.quizOptionDescription}>
                Test your knowledge with multiple choice questions
              </Text>
              <View style={styles.quizOptionButton}>
                <Text style={styles.quizOptionButtonText}>Start Quiz</Text>
                <Ionicons name="arrow-forward" size={16} color="#3b82f6" />
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.quizOptionCard}
              onPress={() => navigateToQuiz('pronunciation')}
              activeOpacity={0.7}
            >
              <View style={styles.quizOptionIcon}>
                <Ionicons name="mic" size={32} color="#8b5cf6" />
              </View>
              <Text style={styles.quizOptionTitle}>Voice Practice</Text>
              <Text style={styles.quizOptionDescription}>
                Practice pronunciation with voice recognition
              </Text>
              <View style={styles.quizOptionButton}>
                <Text style={styles.quizOptionButtonText}>Start Practice</Text>
                <Ionicons name="arrow-forward" size={16} color="#8b5cf6" />
              </View>
            </TouchableOpacity>
          </View>

          <TouchableOpacity 
            style={styles.cancelButton}
            onPress={onClose}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// Main screen for listing, searching, selecting, and managing flashcards
const FlashcardListScreen = ({ navigation }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCards, setSelectedCards] = useState([]);
  const [sortBy, setSortBy] = useState('asc');
  const [filterBy, setFilterBy] = useState('all');
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [flashcards, setFlashcards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [showQuizModal, setShowQuizModal] = useState(false);

  // Fetch user's flashcards from Firestore
  // Fetch user's flashcards from Firestore and listen for changes
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;
    const q = collection(db, 'users', user.uid, 'card_added');
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const cards = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));
      setFlashcards(cards);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e3ecfc' }}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={{ marginTop: 10, color: '#6b7280' }}>Loading flashcards...</Text>
      </View>
    );
  }

  const filteredCards = flashcards
    .filter(card => {
      const matchesSearch = card.word?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        card.definition?.toLowerCase().includes(searchQuery.toLowerCase());
      let statusVal = card.status;
      if (typeof statusVal === 'number') {
        if (statusVal === 1) statusVal = 'new';
        if (statusVal === 2) statusVal = 'reviewing';
        if (statusVal === 3) statusVal = 'learned';
      }
      const matchesFilter = filterBy === 'all' || statusVal === filterBy;
      return matchesSearch && matchesFilter;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'asc': return a.word.localeCompare(b.word); // A-Z
        case 'desc': return b.word.localeCompare(a.word); // Z-A
        default: return a.word.localeCompare(b.word);
      }
    });

  const stats = {
    total: flashcards.length,
    new: flashcards.filter(card => card.status === 1 || card.status === 'new').length,
    reviewing: flashcards.filter(card => card.status === 2 || card.status === 'reviewing').length,
    learned: flashcards.filter(card => card.status === 3 || card.status === 'learned').length,
  };

  // Toggle selection of a card for bulk actions
  const toggleCardSelection = (cardId) => {
    if (selectedCards.includes(cardId)) {
      setSelectedCards(selectedCards.filter(id => id !== cardId));
    } else {
      setSelectedCards([...selectedCards, cardId]);
    }
  };

  // Delete all selected cards from Firestore
  const deleteSelectedCards = async () => {
    if (selectedCards.length === 0) return;
    setDeleting(true);
    try {
      const user = auth.currentUser;
      if (!user) return;
      const deletePromises = selectedCards.map(cardId => 
        deleteDoc(doc(db, 'users', user.uid, 'card_added', cardId))
      );
      await Promise.all(deletePromises);
      setSelectedCards([]);
      setIsSelectionMode(false);
      Alert.alert(
        'Success', 
        `${selectedCards.length} card${selectedCards.length > 1 ? 's' : ''} deleted successfully`
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to delete cards. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  // Navigate to the FlashcardDetail screen with selected cards
  const navigateToFlashcardDetail = () => {
    if (selectedCards.length === 0) {
      Alert.alert('No cards selected', 'Please select cards first.');
      return;
    }

    const selectedCardObjects = flashcards.filter(card => selectedCards.includes(card.id));
    
    try {
      navigation.navigate('FlashcardDetail', { 
        flashcards: selectedCardObjects,
        selectedCards: selectedCardObjects 
      });
      
      setSelectedCards([]);
      setIsSelectionMode(false);
    } catch (error) {
      Alert.alert('Navigation Error', 'Could not navigate to FlashcardDetail screen.');
    }
  };

  // Clear all selected cards and exit selection mode
  const clearSelection = () => {
    setSelectedCards([]);
    setIsSelectionMode(false);
  };

  // Handle bulk actions: delete, quiz, or view as flashcards
  const handleBulkAction = (action) => {
    if (selectedCards.length === 0) {
      Alert.alert('No cards selected', 'Please select cards first.');
      return;
    }
    
    switch (action) {
      case 'delete':
        Alert.alert(
          'Delete Cards',
          `Are you sure you want to delete ${selectedCards.length} selected card${selectedCards.length > 1 ? 's' : ''}?`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: deleteSelectedCards
            }
          ]
        );
        break;
      case 'quiz':
        // Show quiz options modal instead of immediate navigation
        const selectedCardObjects = flashcards.filter(card => selectedCards.includes(card.id));
        setShowQuizModal(true);
        break;
      case 'flashcard':
        navigateToFlashcardDetail();
        break;
    }
  };

  // Render a single flashcard item in the list
  const renderCard = ({ item }) => {
    const isSelected = selectedCards.includes(item.id);
    let tagValue = item.category || item.tag || 'General';
    let reviewInfo = item.reviewCount > 0
      ? `Reviewed ${item.reviewCount} times`
      : 'Not reviewed';
    let statusVal = item.status;
    if (typeof statusVal === 'number') {
      if (statusVal === 1) statusVal = 'new';
      if (statusVal === 2) statusVal = 'reviewing';
      if (statusVal === 3) statusVal = 'learned';
    }

    const categoryColors = getCategoryColor(tagValue);

    return (
      <TouchableOpacity
        style={[
          styles.cardItem,
          isSelected && styles.cardItemSelected
        ]}
        onPress={() => {
          if (isSelectionMode) {
            toggleCardSelection(item.id);
          }
        }}
        onLongPress={() => {
          if (!isSelectionMode) {
            setIsSelectionMode(true);
            toggleCardSelection(item.id);
          }
        }}
        activeOpacity={0.7}
      >
        {isSelectionMode && (
          <View style={styles.selectionIndicator}>
            <Ionicons
              name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={isSelected ? '#3b82f6' : '#d1d5db'}
            />
          </View>
        )}
        <View style={styles.cardContent}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardWord}>{item.word}</Text>
            <View style={styles.cardMeta}>
              <View style={[styles.statusIndicator, { backgroundColor: getStatusColor(statusVal) }]}>
                <Ionicons name={getStatusIcon(statusVal)} size={12} color="#ffffff" />
              </View>
            </View>
          </View>
          <Text style={styles.cardDefinition} numberOfLines={2}>
            {item.definition}
          </Text>
          <View style={styles.cardFooter}>
            <View style={[
              styles.cardTag,
              { 
                backgroundColor: categoryColors.backgroundColor,
              }
            ]}>
              <Text style={[
                styles.cardTagText,
                { color: categoryColors.textColor }
              ]}>
                {tagValue}
              </Text>
            </View>
            <Text style={styles.reviewInfo}>{reviewInfo}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#e3ecfc" />

      {/* Quiz Options Modal */}
      <QuizOptionsModal 
        visible={showQuizModal}
        onClose={() => setShowQuizModal(false)}
        selectedWords={flashcards.filter(card => selectedCards.includes(card.id))}
        navigation={navigation}
        onClearSelection={clearSelection}
      />

      {/* Header */}
      {!isSelectionMode && (
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#374151" />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.title}>Flashcards</Text>
            <Text style={styles.subtitle}>{stats.total} cards</Text>
          </View>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => navigation.navigate('AddWord')}
          >
            <Ionicons name="add" size={24} color="#ffffff" />
          </TouchableOpacity>
        </View>
      )}

      {isSelectionMode && (
        <View style={styles.selectionHeader}>
          <TouchableOpacity
            style={styles.selectionCancel}
            onPress={clearSelection}
          >
            <Text style={styles.selectionCancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.selectionCount}>
            {selectedCards.length} card{selectedCards.length !== 1 ? 's' : ''} selected
          </Text>
          <View style={styles.bulkActions}>
            <TouchableOpacity
              style={[styles.bulkButton, styles.deleteButton]}
              onPress={() => handleBulkAction('delete')}
              disabled={deleting}
            >
              {deleting ? (
                <ActivityIndicator size="small" color="#ef4444" />
              ) : (
                <Ionicons name="trash-outline" size={20} color="#ef4444" />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.bulkButton, styles.flashcardButton]}
              onPress={() => handleBulkAction('flashcard')}
            >
              <Ionicons name="layers-outline" size={20} color="#8b5cf6" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.bulkButton, styles.quizButton]}
              onPress={() => handleBulkAction('quiz')}
            >
              <Ionicons name="help-circle-outline" size={20} color="#3b82f6" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Stats and controls */}
      {!isSelectionMode && (
        <View style={styles.statsContainer}>
          <View style={styles.statsRow}>
            <TouchableOpacity
              style={[styles.statItem, filterBy === 'new' && styles.statItemActive]}
              onPress={() => setFilterBy(filterBy === 'new' ? 'all' : 'new')}
            >
              <Text style={[styles.statNumber, { color: '#ef4444' }]}>{stats.new}</Text>
              <Text style={styles.statLabel}>New</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.statItem, filterBy === 'reviewing' && styles.statItemActive]}
              onPress={() => setFilterBy(filterBy === 'reviewing' ? 'all' : 'reviewing')}
            >
              <Text style={[styles.statNumber, { color: '#f59e0b' }]}>{stats.reviewing}</Text>
              <Text style={styles.statLabel}>Reviewing</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.statItem, filterBy === 'learned' && styles.statItemActive]}
              onPress={() => setFilterBy(filterBy === 'learned' ? 'all' : 'learned')}
            >
              <Text style={[styles.statNumber, { color: '#10b981' }]}>{stats.learned}</Text>
              <Text style={styles.statLabel}>Learned</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.statItem, filterBy === 'all' && styles.statItemActive]}
              onPress={() => setFilterBy('all')}
            >
              <Text style={[styles.statNumber, { color: '#3b82f6' }]}>{stats.total}</Text>
              <Text style={styles.statLabel}>Total</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Search bar & controls */}
      {!isSelectionMode && (
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={20} color="#9ca3af" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search cards..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor="#9ca3af"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={20} color="#9ca3af" />
              </TouchableOpacity>
            )}
            <View style={styles.searchDivider} />
            <TouchableOpacity
              style={styles.sortButton}
              onPress={() => setSortBy(sortBy === 'asc' ? 'desc' : 'asc')}
            >
              <Ionicons name={sortBy === 'asc' ? 'arrow-down' : 'arrow-up'} size={18} color="#6b7280" />
              <Text style={styles.sortText}>{sortBy === 'asc' ? 'A-Z' : 'Z-A'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <FlatList
        data={filteredCards}
        renderItem={renderCard}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="library-outline" size={64} color="#d1d5db" />
            <Text style={styles.emptyText}>No flashcards found</Text>
            <Text style={styles.emptySubtext}>
              {searchQuery ? 'Try adjusting your search' : 'Create your first flashcard'}
            </Text>
            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => navigation.navigate('AddWord')}
            >
              <Text style={styles.emptyButtonText}>Add New Card</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#e3ecfc' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16,
    backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb',
  },
  backButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center' },
  headerCenter: { flex: 1, alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '600', color: '#111827' },
  subtitle: { fontSize: 14, color: '#6b7280', marginTop: 2 },
  addButton: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#3b82f6',
    alignItems: 'center', justifyContent: 'center', shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 4,
  },

  statsContainer: { 
    backgroundColor: '#ffffff', 
    paddingHorizontal: 20, 
    paddingVertical: 24, 
    borderBottomWidth: 0.5,
    borderBottomColor: '#e2e8f0',
    borderTopWidth: 0.5,
    borderTopColor: '#e2e8f0'
  },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  statItem: { 
    alignItems: 'center', 
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    position: 'relative'
  },
  statItemActive: { 
    backgroundColor: 'transparent'
  },
  statNumber: { 
    fontSize: 28, 
    fontWeight: '300', 
    lineHeight: 32,
    marginBottom: 4
  },
  statLabel: { 
    fontSize: 11, 
    color: '#64748b', 
    fontWeight: '500', 
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    lineHeight: 14
  },

  searchContainer: { 
    backgroundColor: 'transparent', 
    paddingHorizontal: 20, 
    paddingVertical: 16 
  },
  searchBar: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#ffffff', 
    borderRadius: 16, 
    paddingHorizontal: 16, 
    paddingVertical: 14, 
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)'
  },
  searchInput: { flex: 1, fontSize: 16, color: '#374151', marginLeft: 12 },
  searchDivider: {
    width: 1,
    height: 20,
    backgroundColor: '#e5e7eb',
    marginHorizontal: 12,
  },
  sortButton: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 8,
  },
  sortText: { fontSize: 14, color: '#6b7280', marginLeft: 6, fontWeight: '500' },

  selectionHeader: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: 20, 
    paddingVertical: 16, 
    backgroundColor: '#ffffff', 
    borderBottomWidth: 1, 
    borderBottomColor: '#e5e7eb',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  selectionCancel: { paddingVertical: 4 },
  selectionCancelText: { fontSize: 16, color: '#3b82f6', fontWeight: '600' },
  selectionCount: { fontSize: 16, fontWeight: '600', color: '#374151' },
  bulkActions: { flexDirection: 'row', alignItems: 'center' },
  bulkButton: { 
    width: 40, 
    height: 40, 
    borderRadius: 20, 
    backgroundColor: '#ffffff', 
    alignItems: 'center', 
    justifyContent: 'center', 
    marginLeft: 8, 
    borderWidth: 1.5, 
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  deleteButton: { borderColor: '#fecaca' },
  flashcardButton: { borderColor: '#e9d5ff' },
  quizButton: { borderColor: '#bfdbfe' },

  listContainer: { paddingHorizontal: 20, paddingVertical: 16 },
  cardItem: { 
    flexDirection: 'row', 
    backgroundColor: '#ffffff', 
    borderRadius: 12, 
    padding: 16, 
    marginBottom: 12, 
    borderWidth: 1, 
    borderColor: '#f3f4f6', 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 1 }, 
    shadowOpacity: 0.05, 
    shadowRadius: 3, 
    elevation: 1 
  },
  cardItemSelected: { borderColor: '#3b82f6', backgroundColor: '#eff6ff', borderWidth: 1.5 },
  selectionIndicator: { marginRight: 12, justifyContent: 'flex-start', paddingTop: 2 },
  cardContent: { flex: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  cardWord: { fontSize: 18, fontWeight: '600', color: '#111827', flex: 1 },
  cardMeta: { flexDirection: 'row', alignItems: 'center' },
  statusIndicator: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardDefinition: { fontSize: 14, color: '#6b7280', lineHeight: 20, marginBottom: 12 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  cardTagText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  reviewInfo: { fontSize: 12, color: '#9ca3af' },

  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#374151', marginTop: 16 },
  emptySubtext: { fontSize: 14, color: '#9ca3af', marginTop: 8, marginBottom: 20 },
  emptyButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  emptyButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 24,
    textAlign: 'center',
  },
  quizOptions: {
    gap: 16,
    marginBottom: 24,
  },
  quizOptionCard: {
    borderWidth: 2,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  quizOptionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  quizOptionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 8,
  },
  quizOptionDescription: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 16,
  },
  quizOptionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quizOptionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3b82f6',
  },
  cancelButton: {
    width: '100%',
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#6b7280',
  },
  });

export default FlashcardListScreen;