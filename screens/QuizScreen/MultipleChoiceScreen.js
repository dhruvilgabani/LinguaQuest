import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  increment,
  getDoc,
  Timestamp,
  runTransaction,
} from 'firebase/firestore';
import { auth, db } from '../../firebaseConfig';

const builtInWords = [
  { word: "gregarious", meaning: "Fond of company; sociable" },
  { word: "audacious", meaning: "Willing to take bold risks" },
  { word: "lucid", meaning: "Expressed clearly; easy to understand" },
  { word: "ephemeral", meaning: "Lasting for a very short time" },
  { word: "benevolent", meaning: "Well meaning and kindly" },
  { word: "resilient", meaning: "Able to recover quickly from difficulties" },
  { word: "candid", meaning: "Truthful and straightforward" },
  { word: "meticulous", meaning: "Very careful and precise" },
  { word: "arduous", meaning: "Very difficult or tiring" },
  { word: "eloquent", meaning: "Fluent or persuasive in speaking or writing" },
  { word: "serendipity", meaning: "The occurrence of pleasant or beneficial events by chance" },
  { word: "elated", meaning: "Extremely happy or joyful" },
  { word: "profound", meaning: "Very deep or intense" },
  { word: "ambiguous", meaning: "Open to more than one interpretation" },
  { word: "vivid", meaning: "Bright and distinct" },
];

const sampleUserWords = [
  { word: "serendipity", meaning: "The occurrence of pleasant or beneficial events by chance" },
  { word: "meticulous", meaning: "Very careful and precise" },
  { word: "arduous", meaning: "Very difficult or tiring" },
  { word: "elated", meaning: "Extremely happy or joyful" },
  { word: "eloquent", meaning: "Fluent or persuasive in speaking or writing" },
  { word: "profound", meaning: "Very deep or intense" },
  { word: "vivid", meaning: "Bright and distinct" },
];

function generateRandomWrongAnswers(correctAnswer, allMeanings, count = 3) {
  const availableMeanings = allMeanings.filter((m) => m !== correctAnswer);
  const shuffled = [...availableMeanings].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

function generateQuizData(userWords, numOptions = 4) {
  const allMeanings = [
    ...userWords.map((w) => w.meaning || w.definition),
    ...builtInWords.map((w) => w.meaning),
  ];

  return userWords.map((entry) => {
    const correctAnswer = entry.meaning || entry.definition;
    const wrongAnswers = generateRandomWrongAnswers(correctAnswer, allMeanings, numOptions - 1);
    const options = [correctAnswer, ...wrongAnswers].sort(() => Math.random() - 0.5);
    const correctIndex = options.indexOf(correctAnswer);

    return {
      question: `What does "${entry.word}" mean?`,
      word: entry.word,
      options,
      correctAnswer: correctIndex,
      explanation: correctAnswer,
    };
  });
}

function getRandomWords(words, count) {
  const shuffled = [...words].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

const MultipleChoiceScreen = ({ navigation, route }) => {
  const [quizData, setQuizData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isUsingSampleData, setIsUsingSampleData] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [score, setScore] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const [isAnswered, setIsAnswered] = useState(false);
  const [showBasePointBadge, setShowBasePointBadge] = useState(false);

  const fetchUserWords = async () => {
    try {
      let learnedWords = [];
      const user = auth.currentUser;
      if (user) {
        const learnedRef = collection(db, 'users', user.uid, 'learned');
        const learnedSnapshot = await getDocs(learnedRef);
        learnedWords = learnedSnapshot.docs.map(doc => {
          const data = doc.data();
          return data.word?.toLowerCase();
        });
      }

      const selectedWords = route?.params?.selectedWords || route?.params?.customWords;
      let userWords = [];

      if (selectedWords && selectedWords.length > 0) {
        userWords = selectedWords.map(word => ({
          word: word.word,
          meaning: word.definition,
        }));
      } else if (user) {
        const wordsRef = collection(db, 'users', user.uid, 'card_added');
        const wordsSnapshot = await getDocs(wordsRef);
        wordsSnapshot.forEach((d) => {
          const wd = d.data();
          userWords.push({
            word: wd.word,
            meaning: wd.definition,
          });
        });
      }

      const filteredUserWords = userWords.filter(
        w => !learnedWords.includes(w.word?.toLowerCase())
      );

      if (filteredUserWords.length > 0) {
        // Pick 10 random user words
        const randomUserWords = getRandomWords(filteredUserWords, 10);
        setQuizData(generateQuizData(randomUserWords, 4));
        setIsUsingSampleData(false);
        setLoading(false);
        return;
      }

      const filteredSampleWords = sampleUserWords.filter(
        w => !learnedWords.includes(w.word?.toLowerCase())
      );
      const randomSampleWords = getRandomWords(filteredSampleWords, 5);
      setIsUsingSampleData(true);
      setQuizData(generateQuizData(randomSampleWords, 4));
      setLoading(false);
    } catch (e) {
      const randomSampleWords = getRandomWords(sampleUserWords, 5);
      setIsUsingSampleData(true);
      setQuizData(generateQuizData(randomSampleWords, 4));
      setLoading(false);
    }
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
      // ---- READS FIRST (no writes yet!) ----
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

      // ---- WRITES AFTER ALL READS ----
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
      quizType: 'multiple_choice',
    });

    const awarded = await bumpQuizChallenge('multiple_choice');
    setShowBasePointBadge(awarded);
  } catch (error) {
    console.error('Error recording quiz completion:', error);
  }
};

  useEffect(() => {
    fetchUserWords();
  }, [route?.params]);

  const currentQuestion = quizData[currentQuestionIndex];
  const progress = quizData.length > 0 ? ((currentQuestionIndex + 1) / quizData.length) * 100 : 0;

  const selectAnswer = (answerIndex) => {
    if (isAnswered || !currentQuestion) return;
    setSelectedAnswer(answerIndex);
    setIsAnswered(true);

    const isCorrect = answerIndex === currentQuestion.correctAnswer;
    if (isCorrect) setScore((s) => s + 1);

    setTimeout(() => {
      nextQuestion();
    }, 1000);
  };

  const nextQuestion = () => {
    if (currentQuestionIndex < quizData.length - 1) {
      setCurrentQuestionIndex((i) => i + 1);
      setSelectedAnswer(null);
      setIsAnswered(false);
    } else {
      recordQuizCompletion(score, quizData.length);
      setShowResult(true);
    }
  };

  const restartQuiz = () => {
    setCurrentQuestionIndex(0);
    setSelectedAnswer(null);
    setScore(0);
    setShowResult(false);
    setIsAnswered(false);
    setShowBasePointBadge(false);
    setLoading(true);
    fetchUserWords(); // Pick new random words
  };

  const getScoreColor = () => {
    const pct = (score / quizData.length) * 100;
    if (pct >= 80) return '#10B981';
    if (pct >= 60) return '#F59E0B';
    return '#EF4444';
  };

  const getScoreMessage = () => {
    const pct = (score / quizData.length) * 100;
    if (pct >= 80) return 'Outstanding Performance! 🌟';
    if (pct >= 60) return 'Well Done! 👏';
    return 'Good Effort! Keep Learning! 📚';
  };

  const getQuizTypeLabel = () => {
    const selectedWords = route?.params?.selectedWords || route?.params?.customWords;
    if (selectedWords && selectedWords.length > 0) {
      return `Selected Words (${selectedWords.length})`;
    }
    return isUsingSampleData ? 'Mixed Quiz' : 'Your Words Quiz';
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366F1" />
          <Text style={styles.loadingText}>Loading your quiz...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!loading && (!quizData || quizData.length === 0)) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Ionicons name="alert-circle" size={48} color="#EF4444" />
          <Text style={styles.loadingText}>No quiz data available</Text>
          <TouchableOpacity 
            style={styles.retryButton} 
            onPress={() => {
              setLoading(true);
              fetchUserWords();
            }}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (!currentQuestion) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366F1" />
          <Text style={styles.loadingText}>Preparing quiz...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (showResult) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#1E293B" />
        <LinearGradient colors={['#1E293B', '#334155', '#475569']} style={styles.header}>
          <View style={styles.headerContent}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <Text style={styles.headerTitle}>Quiz Complete</Text>
              <Text style={styles.headerSubtitle}>{getQuizTypeLabel()}</Text>
            </View>
            <View style={styles.headerRight} />
          </View>
        </LinearGradient>

        <ScrollView style={styles.scrollContainer} contentContainerStyle={styles.scrollContent}>
          <View style={styles.resultContainer}>
            <View style={styles.scoreCard}>
              <View style={[styles.scoreCircle, { borderColor: getScoreColor() }]}>
                <Text style={[styles.scoreText, { color: getScoreColor() }]}>{score}/{quizData.length}</Text>
                <Text style={styles.scorePercentage}>{Math.round((score / quizData.length) * 100)}%</Text>
              </View>
              <Text style={styles.scoreMessage}>{getScoreMessage()}</Text>
              <Text style={styles.scoreDetails}>
                You answered {score} out of {quizData.length} questions correctly
              </Text>

              {showBasePointBadge && (
                <View style={styles.pointsEarned}>
                  <Ionicons name="diamond" size={20} color="#ec4899" />
                  <Text style={styles.pointsText}>+100 Points</Text>
                </View>
              )}
            </View>

            <View style={styles.resultActions}>
              <TouchableOpacity style={[styles.actionButton, styles.restartButton]} onPress={restartQuiz} activeOpacity={0.8}>
                <Ionicons name="refresh" size={22} color="#FFFFFF" />
                <Text style={styles.actionButtonText}>Try Again</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionButton, styles.homeButton]} onPress={() => navigation.navigate('Home')} activeOpacity={0.8}>
                <Ionicons name="home" size={22} color="#FFFFFF" />
                <Text style={styles.actionButtonText}>Home</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1E293B" />
      <LinearGradient colors={['#1E293B', '#334155', '#475569']} style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Multiple Choice</Text>
            <Text style={styles.headerSubtitle}>{getQuizTypeLabel()}</Text>
          </View>
          <View style={styles.headerRight}>
            <View style={styles.counterBadge}>
              <Text style={styles.cardCounter}>{currentQuestionIndex + 1}</Text>
              <Text style={styles.cardTotal}>/{quizData.length}</Text>
            </View>
          </View>
        </View>
        <View style={styles.progressSection}>
          <View style={styles.progressInfo}>
            <Text style={styles.progressLabel}>Progress</Text>
            <Text style={styles.progressPercentage}>{Math.round(progress)}%</Text>
          </View>
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${progress}%` }]} />
            </View>
          </View>
        </View>
      </LinearGradient>

      <ScrollView style={styles.scrollContainer} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.quizContent}>
          <View style={styles.questionCard}>
            <View style={styles.questionHeader}>
              <View style={styles.questionBadge}>
                <Ionicons name="help-circle" size={16} color="#6366F1" />
                <Text style={styles.questionNumber}>Question {currentQuestionIndex + 1}</Text>
              </View>
            </View>

            <View style={styles.wordContainer}>
              <Text style={styles.wordTitle}>{currentQuestion.word}</Text>
            </View>

            <View style={styles.questionTextContainer}>
              <Text style={styles.questionText}>{currentQuestion.question}</Text>
            </View>
          </View>

          <View style={styles.optionsContainer}>
            {currentQuestion.options.map((option, index) => {
              const isCorrect = index === currentQuestion.correctAnswer;
              const isSelectedWrong = isAnswered && index === selectedAnswer && !isCorrect;

              return (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.optionButton,
                    isAnswered && isCorrect && styles.correctOption,
                    isSelectedWrong && styles.wrongOption,
                  ]}
                  onPress={() => selectAnswer(index)}
                  activeOpacity={0.8}
                  disabled={isAnswered}
                >
                  <View style={styles.optionContent}>
                    <View
                      style={[
                        styles.optionNumber,
                        (isAnswered && (isCorrect || isSelectedWrong)) && {
                          backgroundColor: 'rgba(255,255,255,0.2)',
                          borderColor: 'rgba(255,255,255,0.3)',
                        },
                      ]}
                    >
                      <Text style={styles.optionNumberText}>{String.fromCharCode(65 + index)}</Text>
                    </View>
                    <Text
                      style={[
                        styles.optionText,
                        isAnswered && isCorrect && styles.correctOptionText,
                        isSelectedWrong && styles.wrongOptionText,
                      ]}
                    >
                      {option}
                    </Text>
                    {isAnswered && isCorrect && (
                      <View style={styles.optionIcon}>
                        <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />
                      </View>
                    )}
                    {isSelectedWrong && (
                      <View style={styles.optionIcon}>
                        <Ionicons name="close-circle" size={24} color="#FFFFFF" />
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default MultipleChoiceScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 },
  loadingText: { fontSize: 16, color: '#6B7280', fontWeight: '500' },
  retryButton: { 
    backgroundColor: '#6366F1', 
    paddingHorizontal: 20, 
    paddingVertical: 12, 
    borderRadius: 8, 
    marginTop: 16 
  },
  retryButtonText: { 
    color: '#FFFFFF', 
    fontSize: 16, 
    fontWeight: '600' 
  },

  header: { paddingBottom: 16 },
  headerContent: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 },
  backButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
  headerSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '500', marginTop: 2 },
  headerRight: { width: 40, alignItems: 'flex-end' },
  counterBadge: { backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, flexDirection: 'row', alignItems: 'center' },
  cardCounter: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  cardTotal: { color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '500' },

  progressSection: { paddingHorizontal: 20 },
  progressInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '500' },
  progressPercentage: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  progressBarContainer: { width: '100%' },
  progressBar: { height: 4, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#FFFFFF', borderRadius: 2 },

  scrollContainer: { flex: 1 },
  scrollContent: { paddingBottom: 32 },
  quizContent: { paddingHorizontal: 20, paddingTop: 24 },

  questionCard: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20, marginBottom: 24,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 3,
  },
  questionHeader: { flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center', marginBottom: 20 },
  questionBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EEF2FF', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, gap: 6 },
  questionNumber: { color: '#6366F1', fontSize: 14, fontWeight: '600' },

  wordContainer: { marginBottom: 20 },
  wordTitle: { fontSize: 32, fontWeight: '800', color: '#111827', textAlign: 'center', marginBottom: 16, letterSpacing: 0.5 },

  questionTextContainer: { paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  questionText: { fontSize: 18, fontWeight: '600', color: '#374151', textAlign: 'center', lineHeight: 26 },

  optionsContainer: { gap: 12, marginBottom: 24 },
  optionButton: {
    backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, borderWidth: 2, borderColor: '#E5E7EB',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 1,
  },
  correctOption: { borderColor: '#10B981', backgroundColor: '#10B981' },
  wrongOption: { borderColor: '#EF4444', backgroundColor: '#EF4444' },
  optionContent: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  optionNumber: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: '#F8FAFC',
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E2E8F0',
  },
  optionNumberText: { color: '#64748B', fontSize: 14, fontWeight: '700' },
  optionText: { flex: 1, fontSize: 16, fontWeight: '500', color: '#374151', lineHeight: 22 },
  correctOptionText: { color: '#FFFFFF' },
  wrongOptionText: { color: '#FFFFFF' },
  optionIcon: { marginLeft: 8 },

  resultContainer: { paddingHorizontal: 20, paddingTop: 40, alignItems: 'center' },
  scoreCard: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 32, alignItems: 'center', marginBottom: 32, width: '100%',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 5,
  },
  scoreCircle: { width: 120, height: 120, borderRadius: 60, borderWidth: 6, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  scoreText: { fontSize: 28, fontWeight: '700' },
  scorePercentage: { fontSize: 16, fontWeight: '500', color: '#6B7280', marginTop: 4 },
  scoreMessage: { fontSize: 20, fontWeight: '600', color: '#111827', textAlign: 'center', marginBottom: 8 },
  scoreDetails: { fontSize: 14, color: '#6B7280', textAlign: 'center', marginBottom: 16 },
  pointsEarned: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FDF2F8', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, gap: 8 },
  pointsText: { color: '#ec4899', fontSize: 14, fontWeight: '600' },

  resultActions: { flexDirection: 'row', gap: 12, width: '100%', marginBottom: 16 },
  actionButton: { flexDirection: 'row', backgroundColor: '#6366F1', borderRadius: 8, alignItems: 'center', justifyContent: 'center', padding: 16, flex: 1 },
  actionButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16, marginLeft: 8 },
  restartButton: { backgroundColor: '#3B82F6' },
  homeButton: { backgroundColor: '#6B7280' },
});