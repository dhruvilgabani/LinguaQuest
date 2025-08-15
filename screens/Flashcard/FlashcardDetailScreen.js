import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  SafeAreaView,
  Alert,
  Dimensions,
  Animated,
  Easing,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '..//..//firebaseConfig';
import { getAuth } from 'firebase/auth';

const { width } = Dimensions.get('window');

const getStatusColor = (status) => {
  if (typeof status === 'number') {
    if (status === 1) return '#ef4444';    
    if (status === 2) return '#f59e0b';     
    if (status === 3) return '#10b981';     
  }
  switch (status) {
    case 'new': return '#ef4444';
    case 'reviewing': return '#f59e0b';
    case 'learned': return '#10b981';
    default: return '#6b7280';
  }
};

const getStatusIcon = (status) => {
  if (typeof status === 'number') {
    if (status === 1) return 'add-circle';
    if (status === 2) return 'refresh-circle';
    if (status === 3) return 'checkmark-circle';
  }
  switch (status) {
    case 'new': return 'add-circle';
    case 'reviewing': return 'refresh-circle';
    case 'learned': return 'checkmark-circle';
    default: return 'help-circle';
  }
};

const FlashcardDetailScreen = ({ navigation, route }) => {
  const { flashcards = [] } = route.params || {};
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [updating, setUpdating] = useState(false);
  const flipAnimation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!flashcards.length) {
      navigation.goBack();
    }
  }, [flashcards, navigation]);

  useEffect(() => {
    setIsFlipped(false);
    flipAnimation.setValue(0);
  }, [currentIndex]);

  if (!flashcards.length) {
    return null;
  }

  const currentCard = flashcards[currentIndex];

  const flipCard = () => {
    const toValue = isFlipped ? 0 : 1;
    
    Animated.timing(flipAnimation, {
      toValue,
      duration: 600,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      setIsFlipped(!isFlipped);
    });
  };

  const handleStatusChange = async (newStatus) => {
    if (updating) return;

    const statusValue =
      newStatus === 'learned' ? 3 :
      newStatus === 'reviewing' ? 2 : 1;

    const auth = getAuth();
    const user = auth.currentUser;

    if (!user) {
      Alert.alert('Not signed in', 'Please sign in to update card status.');
      return;
    }

    setUpdating(true);
    try {
      const cardRef = doc(db, 'users', user.uid, 'card_added', currentCard.id);
      await updateDoc(cardRef, { status: statusValue });

      currentCard.status = statusValue;
    } catch (error) {
      console.error('Error updating status:', error);
      Alert.alert('Error', 'Failed to update card status. Please try again.');
    } finally {
      setUpdating(false);
    }
  };

  const navigateCard = (direction) => {
    if (direction === 'next') {
      setCurrentIndex((prev) => (prev + 1) % flashcards.length);
    } else {
      setCurrentIndex((prev) =>
        prev === 0 ? flashcards.length - 1 : prev - 1
      );
    }
  };

  let statusVal = currentCard.status;
  if (typeof statusVal === 'number') {
    if (statusVal === 1) statusVal = 'new';
    if (statusVal === 2) statusVal = 'reviewing';
    if (statusVal === 3) statusVal = 'learned';
  }

  const frontInterpolate = flipAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  
  const backInterpolate = flipAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });

  const frontOpacity = flipAnimation.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0, 0],
  });

  const backOpacity = flipAnimation.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0, 1],
  });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#e3ecfc" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerButton}>
          <Ionicons name="arrow-back" size={24} color="#374151" />
        </TouchableOpacity>
        
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>Flashcard Study</Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {currentIndex + 1} of {flashcards.length}
          </Text>
        </View>
        
        <View style={styles.headerRight}>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(currentCard.status) }]}>
            <Ionicons
              name={getStatusIcon(currentCard.status)}
              size={16}
              color="#fff"
            />
            <Text style={styles.statusText} numberOfLines={1}>
              {statusVal.charAt(0).toUpperCase() + statusVal.slice(1)}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.cardContainer}>
        <TouchableOpacity onPress={flipCard} style={styles.cardWrapper} activeOpacity={0.9}>
          <Animated.View 
            style={[
              styles.card, 
              styles.cardFront,
              {
                transform: [{ rotateY: frontInterpolate }],
                opacity: frontOpacity,
              }
            ]}
          >
            <View style={styles.cardContent}>
              <Text style={styles.cardLabel}>Word</Text>
              <Text style={styles.cardWord}>{currentCard.word}</Text>
              <Text style={styles.cardPartOfSpeech}>{currentCard.partOfSpeech || ''}</Text>
            </View>
            <View style={styles.flipHint}>
              <Ionicons name="refresh" size={20} color="#9ca3af" />
              <Text style={styles.flipHintText}>Tap to see definition</Text>
            </View>
          </Animated.View>

          <Animated.View 
            style={[
              styles.card, 
              styles.cardBack,
              {
                transform: [{ rotateY: backInterpolate }],
                opacity: backOpacity,
              }
            ]}
          >
            <View style={styles.cardContent}>
              <Text style={styles.cardLabel}>Definition</Text>
              <Text style={styles.cardDefinition}>{currentCard.definition}</Text>
            </View>
            <View style={styles.flipHint}>
              <Ionicons name="refresh" size={20} color="#9ca3af" />
              <Text style={styles.flipHintText}>Tap to see word</Text>
            </View>
          </Animated.View>
        </TouchableOpacity>
      </View>

      <View style={styles.statusSection}>
        <Text style={styles.statusSectionTitle}>How well do you know this word?</Text>
        <View style={styles.statusButtons}>
          <TouchableOpacity
            onPress={() => handleStatusChange('new')}
            style={[
              styles.statusButton, 
              statusVal === 'new' && styles.statusButtonActive,
              updating && styles.statusButtonDisabled
            ]}
            disabled={updating}
          >
            <Ionicons name="add-circle" size={24} color={statusVal === 'new' ? '#ffffff' : '#ef4444'} />
            <Text style={[
              styles.statusButtonText, 
              statusVal === 'new' && styles.statusButtonTextActive
            ]}>
              New
            </Text>
            <Text style={[
              styles.statusButtonSubtext, 
              statusVal === 'new' && styles.statusButtonTextActive
            ]}>
              Just learning
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleStatusChange('reviewing')}
            style={[
              styles.statusButton, 
              statusVal === 'reviewing' && styles.statusButtonActive,
              updating && styles.statusButtonDisabled
            ]}
            disabled={updating}
          >
            <Ionicons name="refresh-circle" size={24} color={statusVal === 'reviewing' ? '#ffffff' : '#f59e0b'} />
            <Text style={[
              styles.statusButtonText, 
              statusVal === 'reviewing' && styles.statusButtonTextActive
            ]}>
              Reviewing
            </Text>
            <Text style={[
              styles.statusButtonSubtext, 
              statusVal === 'reviewing' && styles.statusButtonTextActive
            ]}>
              Getting there
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleStatusChange('learned')}
            style={[
              styles.statusButton, 
              statusVal === 'learned' && styles.statusButtonActive,
              updating && styles.statusButtonDisabled
            ]}
            disabled={updating}
          >
            <Ionicons name="checkmark-circle" size={24} color={statusVal === 'learned' ? '#ffffff' : '#10b981'} />
            <Text style={[
              styles.statusButtonText, 
              statusVal === 'learned' && styles.statusButtonTextActive
            ]}>
              Learned
            </Text>
            <Text style={[
              styles.statusButtonSubtext, 
              statusVal === 'learned' && styles.statusButtonTextActive
            ]}>
              I know this
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.bottomNavigation}>
        <TouchableOpacity 
          onPress={() => navigateCard('prev')} 
          style={styles.navButton}
          disabled={flashcards.length <= 1}
        >
          <Ionicons name="chevron-back" size={24} color={flashcards.length <= 1 ? '#d1d5db' : '#6b7280'} />
          <Text style={[styles.navButtonText, flashcards.length <= 1 && styles.navButtonTextDisabled]}>
            Previous
          </Text>
        </TouchableOpacity>

        <View style={styles.progressIndicator}>
          <Text style={styles.progressText}>{currentIndex + 1} / {flashcards.length}</Text>
          <View style={styles.progressBar}>
            <View 
              style={[
                styles.progressFill, 
                { width: `${((currentIndex + 1) / flashcards.length) * 100}%` }
              ]} 
            />
          </View>
        </View>

        <TouchableOpacity 
          onPress={() => navigateCard('next')} 
          style={styles.navButton}
          disabled={flashcards.length <= 1}
        >
          <Text style={[styles.navButtonText, flashcards.length <= 1 && styles.navButtonTextDisabled]}>
            Next
          </Text>
          <Ionicons name="chevron-forward" size={24} color={flashcards.length <= 1 ? '#d1d5db' : '#6b7280'} />
        </TouchableOpacity>
      </View>

      
      <View style={styles.tabBarSpacer} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#e3ecfc' 
  },

  header: {
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    paddingHorizontal: 16, 
    paddingVertical: 12,
    backgroundColor: '#ffffff', 
    borderBottomWidth: 1, 
    borderBottomColor: '#e5e7eb',
    minHeight: 60,
  },
  headerButton: {
    width: 36, 
    height: 36, 
    borderRadius: 18, 
    backgroundColor: '#f3f4f6',
    alignItems: 'center', 
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerCenter: { 
    flex: 1, 
    alignItems: 'center',
    marginHorizontal: 12,
    minWidth: 0, 
  },
  headerTitle: { 
    fontSize: 17, 
    fontWeight: '600', 
    color: '#111827',
    textAlign: 'center',
  },
  headerSubtitle: { 
    fontSize: 13, 
    color: '#6b7280', 
    marginTop: 2,
    textAlign: 'center',
  },
  headerRight: { 
    alignItems: 'flex-end',
    flexShrink: 0,
    minWidth: 90,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
    marginLeft: 5,
  },

  cardContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 20, // Reduced from 40 to save space
  },
  cardWrapper: {
    width: width - 40,
    height: 280, // Reduced from 300 to save space
    position: 'relative',
  },
  card: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
    backfaceVisibility: 'hidden',
    justifyContent: 'space-between',
  },
  cardFront: {
    backgroundColor: '#ffffff',
  },
  cardBack: {
    backgroundColor: '#f8fafc',
  },
  cardContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardLabel: {
    fontSize: 14,
    color: '#9ca3af',
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 16,
  },
  cardWord: {
    fontSize: 36,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 8,
  },
  cardPartOfSpeech: {
    fontSize: 16,
    color: '#6b7280',
    fontStyle: 'italic',
  },
  cardDefinition: {
    fontSize: 20,
    color: '#374151',
    textAlign: 'center',
    lineHeight: 28,
  },
  flipHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  flipHintText: {
    fontSize: 12,
    color: '#9ca3af',
    marginLeft: 6,
    fontWeight: '500',
  },

  statusSection: {
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    marginBottom: 10, // Reduced margin
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  statusSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    textAlign: 'center',
    marginBottom: 20,
  },
  statusButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statusButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
    marginHorizontal: 6,
    borderRadius: 12,
    backgroundColor: '#f9fafb',
    borderWidth: 2,
    borderColor: '#e5e7eb',
  },
  statusButtonActive: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  statusButtonDisabled: {
    opacity: 0.5,
  },
  statusButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    marginTop: 8,
    textAlign: 'center',
  },
  statusButtonTextActive: {
    color: '#ffffff',
  },
  statusButtonSubtext: {
    fontSize: 10,
    color: '#9ca3af',
    marginTop: 2,
    textAlign: 'center',
  },

  bottomNavigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    minWidth: 90,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  navButtonText: {
    fontSize: 15,
    color: '#374151',
    fontWeight: '600',
    marginHorizontal: 4,
  },
  navButtonTextDisabled: {
    color: '#9ca3af',
  },
  progressIndicator: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 20,
    backgroundColor: '#ffffff',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  progressText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '600',
    marginBottom: 8,
  },
  progressBar: {
    width: '100%',
    height: 4,
    backgroundColor: '#e5e7eb',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#3b82f6',
    borderRadius: 2,
  },

  tabBarSpacer: {
    height: 85, 
    backgroundColor: 'transparent',
  },
});

export default FlashcardDetailScreen;