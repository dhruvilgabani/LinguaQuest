import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  SafeAreaView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { Audio } from 'expo-av';
import { 
  collection, 
  getDocs, 
  doc, 
  setDoc, 
  updateDoc, 
  increment, 
  getDoc, 
  Timestamp, 
  runTransaction 
} from 'firebase/firestore';
import { auth, db } from '../../firebaseConfig';

const sampleUserWords = [
  { word: 'serendipity', definition: 'The occurrence of pleasant or beneficial events by chance' },
  { word: 'meticulous', definition: 'Very careful and precise' },
  { word: 'arduous', definition: 'Very difficult or tiring' },
  { word: 'elated', definition: 'Extremely happy or joyful' },
  { word: 'eloquent', definition: 'Fluent or persuasive in speaking or writing' },
];

const getRandomWords = (words, count = 5) => {
  const shuffled = [...words].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((word, index) => ({
    ...word,
    quizId: index + 1,
  }));
};

const PronunciationScreen = ({ navigation, route }) => {
  const [selectedWords, setSelectedWords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [practiceScore, setPracticeScore] = useState(0);
  const [completedWords, setCompletedWords] = useState([]);
  const [showResult, setShowResult] = useState(false);
  const [recording, setRecording] = useState(null);
  const [hasRecording, setHasRecording] = useState(false);
  const [recordedUri, setRecordedUri] = useState(null);
  const [showBasePointBadge, setShowBasePointBadge] = useState(false);

  const fetchUserWords = async () => {
    let learnedWords = [];
    const user = auth.currentUser;
    if (user) {
      const learnedRef = collection(db, 'users', user.uid, 'learned');
      const learnedSnapshot = await getDocs(learnedRef);
      learnedWords = learnedSnapshot.docs.map(doc => {
        const data = doc.data();
        return (data.word || '').trim().toLowerCase();
      });
    }
    const routeWords = route?.params?.selectedWords || route?.params?.customWords;
    let userWords = [];

    if (routeWords && routeWords.length > 0) {
      userWords = routeWords.map(word => ({
        word: word.word,
        definition: word.definition,
      }));
    } else if (user) {
      const wordsRef = collection(db, 'users', user.uid, 'card_added');
      const wordsSnapshot = await getDocs(wordsRef);
      wordsSnapshot.forEach((d) => {
        const wd = d.data();
        userWords.push({
          word: wd.word,
          definition: wd.definition,
        });
      });
    }

    const filteredUserWords = userWords.filter(
      w => {
        const quizWord = (w.word || '').trim().toLowerCase();
        return quizWord && !learnedWords.includes(quizWord);
      }
    );

    if (filteredUserWords.length > 0) {
      setSelectedWords(getRandomWords(filteredUserWords));
      setLoading(false);
      return;
    }

    const filteredSampleWords = sampleUserWords.filter(
      w => {
        const quizWord = (w.word || '').trim().toLowerCase();
        return quizWord && !learnedWords.includes(quizWord);
      }
    );
    setSelectedWords(getRandomWords(filteredSampleWords));
    setLoading(false);
  };

  const awardPoints = async (pointsToAdd) => {
    try {
      const user = auth.currentUser;
      if (!user) return;
      const userStatsRef = doc(db, 'users', user.uid, 'stats', 'points');

      try {
        await updateDoc(userStatsRef, {
          totalPoints: increment(pointsToAdd),
          updatedAt: new Date(),
        });
      } catch (error) {
        if (error.code === 'not-found') {
          await setDoc(userStatsRef, {
            totalPoints: pointsToAdd,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        } else {
          throw error;
        }
      }
    } catch (error) {
      console.error('Error awarding points:', error);
    }
  };

  const shouldShowBaseQuizPoints = async () => {
    try {
      const user = auth.currentUser;
      if (!user) return false;

      const today = new Date().toDateString();
      const challengesRef = doc(db, 'users', user.uid, 'challenges', today);
      const snap = await getDoc(challengesRef);

      if (!snap.exists()) return true;

      const data = snap.data();
      const quizChallenge = (data.challenges || []).find((c) => c.type === 'quiz');

      if (!quizChallenge) return true;

      if (quizChallenge.completed || quizChallenge.current >= quizChallenge.target) {
        return false;
      }

      return true;
    } catch (error) {
      console.error('Error checking quiz points visibility:', error);
      return false;
    }
  };

const updateQuizChallenge = async () => {
  try {
    const user = auth.currentUser;
    if (!user) return;

    const today = new Date().toDateString();
    const challengesRef = doc(db, 'users', user.uid, 'challenges', today);
    const pointsRef = doc(db, 'users', user.uid, 'stats', 'points');

    await runTransaction(db, async (tx) => {
      const chSnap = await tx.get(challengesRef);
      if (!chSnap.exists()) {
        console.log('No challenges document found for today');
        return;
      }

      const pointsSnap = await tx.get(pointsRef);

      const data = chSnap.data();
      const challenges = data.challenges || [];
      const idx = challenges.findIndex((c) => c.type === 'quiz');
      
      if (idx === -1) {
        console.log('No quiz challenge found');
        return;
      }

      const ch = challenges[idx];
      const wasCompleted = !!ch.completed;
      const currentProgress = ch.current || 0;
      const newCurrent = Math.min(currentProgress + 1, ch.target || 2);
      const nowCompleted = newCurrent >= (ch.target || 2);

      console.log(`Quiz Challenge Update: ${currentProgress} -> ${newCurrent}, completed: ${wasCompleted} -> ${nowCompleted}`);

      const updated = [...challenges];
      updated[idx] = { ...ch, current: newCurrent, completed: nowCompleted };

      tx.update(challengesRef, { 
        challenges: updated, 
        updatedAt: new Date() 
      });

      if (!wasCompleted && nowCompleted) {
        console.log(`Awarding ${ch.reward || 100} points for completing quiz challenge`);
        
        if (pointsSnap.exists()) {
          tx.update(pointsRef, {
            totalPoints: increment(ch.reward || 100),
            updatedAt: new Date(),
          });
        } else {
          tx.set(pointsRef, {
            totalPoints: ch.reward || 100,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
      }
    });
  } catch (error) {
    console.error('Error updating quiz challenge:', error);
  }
};


  const bumpQuizChallenge = async (quizType /* 'multiple_choice' | 'pronunciation' */) => {
  try {
    const user = auth.currentUser;
    if (!user) return false;

    const today = new Date().toDateString();
    const challengesRef = doc(db, 'users', user.uid, 'challenges', today);
    const pointsRef = doc(db, 'users', user.uid, 'stats', 'points');

    let awarded = false;

    await runTransaction(db, async (tx) => {
      const [chSnap, ptsSnap] = await Promise.all([
        tx.get(challengesRef),
        tx.get(pointsRef),
      ]);

      const base = chSnap.exists()
        ? chSnap.data()
        : { challenges: [], date: today, createdAt: new Date() };

      const list = Array.isArray(base.challenges) ? [...base.challenges] : [];

      let idx = list.findIndex((c) => c?.type === 'quiz');
      if (idx === -1) {
        list.push({
          id: 'complete_quiz',
          title: 'Complete 2 Quizzes',
          target: 2,
          current: 0,
          reward: 100,
          completed: false,
          type: 'quiz',
          byType: { multiple_choice: 0, pronunciation: 0 },
        });
        idx = list.length - 1;
      }

      const ch = list[idx];
      const byType = { multiple_choice: 0, pronunciation: 0, ...(ch.byType || {}) };
      byType[quizType] = (byType[quizType] || 0) + 1;

      const total = (byType.multiple_choice || 0) + (byType.pronunciation || 0);
      const target = ch.target || 2;

      const wasCompleted = !!ch.completed;
      const newCurrent = Math.min(total, target);
      const nowCompleted = newCurrent >= target;

      list[idx] = { ...ch, byType, current: newCurrent, completed: nowCompleted };

      if (chSnap.exists()) {
        tx.update(challengesRef, { challenges: list, updatedAt: new Date() });
      } else {
        tx.set(challengesRef, { ...base, challenges: list, updatedAt: new Date() });
      }

      if (!wasCompleted && nowCompleted) {
        const reward = ch.reward ?? 100;
        if (ptsSnap.exists()) {
          tx.update(pointsRef, { totalPoints: increment(reward), updatedAt: new Date() });
        } else {
          tx.set(pointsRef, { totalPoints: reward, createdAt: new Date(), updatedAt: new Date() });
        }
        awarded = true;
      }
    });

    return awarded;
  } catch (e) {
    console.error('bumpQuizChallenge error:', e);
    return false;
  }
};


  const recordQuizCompletion = async (finalScore, totalQuestions) => {
  try {
    const user = auth.currentUser;
    if (!user) return;

    const quizCompletionRef = doc(collection(db, 'users', user.uid, 'quiz_completions'));
    await setDoc(quizCompletionRef, {
      score: finalScore,
      totalQuestions,
      percentage: Math.round((finalScore / totalQuestions) * 100),
      completedAt: Timestamp.now(),
      quizType: 'pronunciation',
    });

    const awarded = await bumpQuizChallenge('pronunciation');
    setShowBasePointBadge(awarded);
  } catch (error) {
    console.error('Error recording quiz completion:', error);
  }
};


  useEffect(() => {
    fetchUserWords();
  }, [route?.params]);

  const currentWord = selectedWords[currentWordIndex];

  useEffect(() => {
    return () => {
      if (recording && recording._loaded) {
        recording
          .stopAndUnloadAsync()
          .catch((err) => console.error('Recording cleanup error:', err.message));
        setRecording(null);
      }
    };
  }, [recording]);

  const playCorrectPronunciation = async () => {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false, 
      });
      await Speech.stop();
      setTimeout(() => {
        Speech.speak(currentWord.word, {
          language: 'en-US',
          pitch: 1.0,
          rate: 0.6,
          volume: 1.0,
        });
      }, 100);
    } catch (error) {
      Alert.alert('Error', 'Could not play pronunciation.');
      console.error('Speech error:', error.message);
    }
  };

  const startListening = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant microphone permission.');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const recordingOptions = {
        android: {
          extension: '.wav',
          outputFormat: Audio.AndroidOutputFormat.PCM,
          audioEncoder: Audio.AndroidAudioEncoder.DEFAULT,
          sampleRate: 44100,
          numberOfChannels: 1,
          bitRate: 128000,
        },
        ios: {
          extension: '.wav',
          outputFormat: Audio.IOSOutputFormat.LINEARPCM,
          sampleRate: 44100,
          numberOfChannels: 1,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
        },
        web: {
          mimeType: 'audio/wav',
          bitsPerSecond: 128000,
        },
      };

      const newRecording = new Audio.Recording();
      await newRecording.prepareToRecordAsync(recordingOptions);
      await newRecording.startAsync();
      setRecording(newRecording);
      setIsListening(true);
      setHasRecording(false);
      setRecordedUri(null);
    } catch (error) {
      setIsListening(false);
      Alert.alert('Error', 'Unable to start recording.');
      console.error('Start error:', error.message);
    }
  };

  const stopListening = async () => {
    try {
      setIsListening(false);

      if (recording) {
        await recording.stopAndUnloadAsync();
        const uri = recording.getURI();
        setRecordedUri(uri);
        setRecording(null);
        setHasRecording(true);
        console.log('Recording saved at:', uri);
      }
    } catch (error) {
      setIsListening(false);
      setRecording(null);
      Alert.alert('Error', 'Unable to stop recording.');
      console.error('Stop error:', error.message);
    }
  };

  const playRecording = async () => {
    if (!recordedUri) {
      Alert.alert('Error', 'No recording available to play.');
      return;
    }

    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false, 
      });
      const { sound } = await Audio.Sound.createAsync(
        { uri: recordedUri },
        { shouldPlay: true }
      );
      await sound.playAsync();
      sound.setOnPlaybackStatusUpdate(async (status) => {
        if (status.didJustFinish) {
          await sound.unloadAsync();
        }
      });
    } catch (error) {
      Alert.alert('Error', 'Could not play recording.');
      console.error('Playback error:', error.message);
    }
  };

  const handlePronunciationFeedback = (isCorrect) => {
    if (isCorrect) {
      if (!completedWords.includes(currentWord.quizId)) {
        setPracticeScore((prevScore) => prevScore + 1);
        setCompletedWords((prevWords) => [...prevWords, currentWord.quizId]);
      }
    }
    if (currentWordIndex < selectedWords.length - 1) {
      setCurrentWordIndex((prevIndex) => prevIndex + 1);
      setHasRecording(false);
      setRecordedUri(null);
    } else {
      recordQuizCompletion(practiceScore + (isCorrect ? 1 : 0), selectedWords.length);
      setShowResult(true);
    }
  };

  const restartPractice = async () => {
    setCurrentWordIndex(0);
    setPracticeScore(0);
    setCompletedWords([]);
    setShowResult(false);
    setHasRecording(false);
    setRecordedUri(null);
    setShowBasePointBadge(false); 
    setLoading(true);
    await fetchUserWords(); 
  };

  if (loading || !currentWord) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ fontSize: 18, color: '#6366F1' }}>Loading words...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return showResult ? (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Results</Text>
        <View style={styles.placeholder} />
      </View>
      <View style={styles.content}>
        <View style={styles.resultContainer}>
          <View style={styles.scoreDisplay}>
            <Text style={styles.scoreNumber}>{practiceScore}</Text>
            <Text style={styles.scoreTotal}>/ {selectedWords.length}</Text>
          </View>
          <Text style={styles.scoreMessage}>
            {practiceScore / selectedWords.length >= 0.8
              ? 'Excellent!'
              : practiceScore / selectedWords.length >= 0.6
              ? 'Good Job!'
              : 'Keep Practicing!'}
          </Text>
          <Text style={styles.scoreSubtext}>Words pronounced correctly</Text>

          
          {showBasePointBadge && (
            <View style={styles.pointsEarned}>
              <Ionicons name="diamond" size={20} color="#ec4899" />
              <Text style={styles.pointsText}>+100 Points</Text>
            </View>
          )}
        </View>
        <View style={styles.buttonGroup}>
          <TouchableOpacity
            style={[styles.button, styles.primaryButton]}
            onPress={restartPractice}
          >
            <Text style={styles.buttonText}>Practice Again</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.button, styles.secondaryButton]}
            onPress={() => navigation.navigate('Home')}
          >
            <Text style={[styles.buttonText, styles.secondaryButtonText]}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  ) : (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Pronunciation Practice</Text>
        <Text style={styles.counter}>
          {currentWordIndex + 1}/{selectedWords.length}
        </Text>
      </View>
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${((currentWordIndex + 1) / selectedWords.length) * 100}%` },
            ]}
          />
        </View>
      </View>
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.wordSection}>
          <View style={styles.wordHeader}>
            {completedWords.includes(currentWord.quizId) && (
              <Ionicons name="checkmark-circle" size={20} color="#22C55E" />
            )}
          </View>
          <Text style={styles.wordText}>{currentWord.word}</Text>
          <Text style={styles.definitionText}>{currentWord.definition}</Text>
          <TouchableOpacity style={styles.listenButton} onPress={playCorrectPronunciation}>
            <Ionicons name="volume-high" size={20} color="#6366F1" />
            <Text style={styles.listenText}>Listen</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.practiceSection}>
          <Text style={styles.practiceTitle}>Your turn</Text>
          <Text style={styles.practiceSubtitle}>Tap the microphone and say the word</Text>
          <TouchableOpacity
            style={[styles.micButton, isListening && styles.micButtonActive]}
            onPress={isListening ? stopListening : startListening}
          >
            <Ionicons name={isListening ? 'mic' : 'mic-outline'} size={28} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.micStatus}>{isListening ? 'Listening...' : 'Tap to start'}</Text>
          {hasRecording && (
            <View style={styles.resultBox}>
              <TouchableOpacity style={styles.playButton} onPress={playRecording}>
                <Ionicons name="play" size={20} color="#6366F1" />
                <Text style={styles.playText}>Play Your Recording</Text>
              </TouchableOpacity>
              <View style={styles.feedbackButtons}>
                <TouchableOpacity
                  style={[styles.feedbackButton, styles.correctButton]}
                  onPress={() => handlePronunciationFeedback(true)}
                >
                  <Text style={styles.feedbackButtonText}>Correct</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.feedbackButton, styles.incorrectButton]}
                  onPress={() => handlePronunciationFeedback(false)}
                >
                  <Text style={styles.feedbackButtonText}>Incorrect</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
        <View style={styles.navigation}>
          <TouchableOpacity
            style={[
              styles.navButton,
              styles.secondaryButton,
              currentWordIndex === 0 && styles.disabledButton,
            ]}
            onPress={() => {
              if (currentWordIndex > 0) {
                setCurrentWordIndex((prevIndex) => prevIndex - 1);
                setHasRecording(false);
                setRecordedUri(null);
              }
            }}
            disabled={currentWordIndex === 0}
          >
            <Text
              style={[
                styles.buttonText,
                styles.secondaryButtonText,
                currentWordIndex === 0 && styles.disabledButtonText,
              ]}
            >
              Previous
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.navButton, styles.primaryButton, hasRecording && styles.disabledButton]}
            onPress={() => {
              if (currentWordIndex < selectedWords.length - 1) {
                setCurrentWordIndex((prevIndex) => prevIndex + 1);
                setHasRecording(false);
                setRecordedUri(null);
              } else {
                recordQuizCompletion(practiceScore, selectedWords.length);
                setShowResult(true);
              }
            }}
            disabled={hasRecording}
          >
            <Text style={[styles.buttonText, hasRecording && styles.disabledButtonText]}>
              {currentWordIndex < selectedWords.length - 1 ? 'Next' : 'Finish'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  counter: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  placeholder: { width: 40 },
  progressContainer: { paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#FFFFFF' },
  progressBar: {
    height: 4,
    backgroundColor: '#F3F4F6',
    borderRadius: 2,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#6366F1',
    borderRadius: 2,
  },
  content: { flex: 1, backgroundColor: '#F9FAFB' },
  wordSection: {
    backgroundColor: '#FFFFFF',
    margin: 20,
    padding: 24,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  wordHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: 16,
  },
  wordText: {
    fontSize: 32,
    fontWeight: '700',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 16,
  },
  definitionText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  listenButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F4FF',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  listenText: {
    color: '#6366F1',
    fontSize: 14,
    fontWeight: '600',
  },
  practiceSection: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  practiceTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  practiceSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 24,
  },
  micButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  micButtonActive: {
    backgroundColor: '#EF4444',
    shadowColor: '#EF4444',
  },
  micStatus: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  resultBox: {
    backgroundColor: '#F9FAFB',
    padding: 16,
    borderRadius: 8,
    width: '100%',
    marginTop: 16,
  },
  playButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F4FF',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
    marginBottom: 12,
  },
  playText: {
    color: '#6366F1',
    fontSize: 14,
    fontWeight: '600',
  },
  feedbackButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  feedbackButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  correctButton: {
    backgroundColor: '#22C55E',
  },
  incorrectButton: {
    backgroundColor: '#EF4444',
  },
  feedbackButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  navigation: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 12,
  },
  navButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryButton: { backgroundColor: '#6366F1' },
  secondaryButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  disabledButton: {
    backgroundColor: '#F9FAFB',
    borderColor: '#F3F4F6',
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  secondaryButtonText: { color: '#374151' },
  disabledButtonText: { color: '#9CA3AF' },
  resultContainer: {
    backgroundColor: '#FFFFFF',
    margin: 20,
    padding: 32,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  scoreDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 12,
  },
  scoreNumber: {
    fontSize: 48,
    fontWeight: '700',
    color: '#6366F1',
  },
  scoreTotal: {
    fontSize: 24,
    fontWeight: '600',
    color: '#9CA3AF',
    marginLeft: 4,
  },
  scoreMessage: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  scoreSubtext: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  pointsEarned: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#FDF2F8', 
    paddingHorizontal: 16, 
    paddingVertical: 8, 
    borderRadius: 20, 
    gap: 8 
  },
  pointsText: { 
    color: '#ec4899', 
    fontSize: 14, 
    fontWeight: '600' 
  },
  buttonGroup: {
    paddingHorizontal: 20,
    gap: 12,
  },
  button: {
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
});

export default PronunciationScreen;