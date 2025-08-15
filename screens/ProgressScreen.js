import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getAuth } from 'firebase/auth';
import { db } from '../firebaseConfig';
import { doc, getDoc, collection, onSnapshot, query, where, orderBy, limit } from 'firebase/firestore';

const { width } = Dimensions.get('window');

const ProgressScreen = ({ navigation }) => {
  const [wordCount, setWordCount] = useState(0);
  const [dayStreak, setDayStreak] = useState(0);
  const [points, setPoints] = useState(0);
  const [todayWordsAdded, setTodayWordsAdded] = useState(0);
  const [todayQuizzesCompleted, setTodayQuizzesCompleted] = useState(0);
  const [weeklyWords, setWeeklyWords] = useState(0);
  const [monthlyWords, setMonthlyWords] = useState(0);
  const [monthlyQuizzes, setMonthlyQuizzes] = useState(0);
  const [loading, setLoading] = useState(true);

  const getTodayString = () => new Date().toDateString();
  
  const getWeekStartString = () => {
    const today = new Date();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    return startOfWeek.toDateString();
  };

  const getMonthStartString = () => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1).toDateString();
  };

  useEffect(() => {
    const authInstance = getAuth();
    const currentUser = authInstance.currentUser;
    if (!currentUser) {
      setLoading(false);
      return;
    }

    const userId = currentUser.uid;
    const today = getTodayString();
    const weekStart = getWeekStartString();
    const monthStart = getMonthStartString();

    const wordsColRef = collection(db, 'users', userId, 'card_added');
    const unsubscribeWordCount = onSnapshot(wordsColRef, (wordsSnapshot) => {
      setWordCount(wordsSnapshot.size);
      
      let todayWords = 0;
      let weekWords = 0;
      let monthWords = 0;
      
      wordsSnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.createdAt && data.createdAt.toDate) {
          const wordDate = data.createdAt.toDate().toDateString();
          const wordDateObj = data.createdAt.toDate();
          
          if (wordDate === today) todayWords++;
          if (wordDateObj >= new Date(weekStart)) weekWords++;
          if (wordDateObj >= new Date(monthStart)) monthWords++;
        }
      });
      
      setTodayWordsAdded(todayWords);
      setWeeklyWords(weekWords);
      setMonthlyWords(monthWords);
    });

    const quizColRef = collection(db, 'users', userId, 'quiz_completions');
    const unsubscribeQuiz = onSnapshot(quizColRef, (quizSnapshot) => {
      let todayQuizzes = 0;
      let monthQuizzes = 0;
      
      quizSnapshot.forEach((doc) => {
        const data = doc.data();
        
        if (data.completedAt && data.completedAt.toDate) {
          const quizDate = data.completedAt.toDate().toDateString();
          const quizDateObj = data.completedAt.toDate();
          
          if (quizDate === today) todayQuizzes++;
          if (quizDateObj >= new Date(monthStart)) monthQuizzes++;
        }
      });
      
      setTodayQuizzesCompleted(todayQuizzes);
      setMonthlyQuizzes(monthQuizzes);
    });

    const pointsRef = doc(db, 'users', userId, 'stats', 'points');
    const unsubscribePoints = onSnapshot(pointsRef, (pointsDoc) => {
      if (pointsDoc.exists()) {
        setPoints(pointsDoc.data().totalPoints || 0);
      }
    });

    const userStatsRef = doc(db, 'users', userId, 'stats', 'streaks');
    const unsubscribeStats = onSnapshot(userStatsRef, (statsDoc) => {
      if (statsDoc.exists()) {
        setDayStreak(statsDoc.data().dayStreak || 0);
      }
      setLoading(false);
    });

    return () => {
      unsubscribeWordCount();
      unsubscribeQuiz();
      unsubscribePoints();
      unsubscribeStats();
    };
  }, []);

  const Header = () => (
    <View style={styles.header}>
      <TouchableOpacity 
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <Ionicons name="arrow-back" size={24} color="#111827" />
      </TouchableOpacity>
      <Text style={styles.headerTitle}>Progress</Text>
      <View style={styles.headerSpacer} />
    </View>
  );

  const TodayStats = () => (
    <View style={styles.section}>
      <View style={styles.todayCard}>
        <Text style={styles.todayTitle}>Today's Progress</Text>
        <View style={styles.todayGrid}>
          <View style={styles.todayItem}>
            <View style={[styles.todayIcon, { backgroundColor: '#3b82f615' }]}>
              <Ionicons name="book-outline" size={28} color="#3b82f6" />
            </View>
            <Text style={styles.todayValue}>{todayWordsAdded}</Text>
            <Text style={styles.todayLabel}>Words Added</Text>
          </View>
          <View style={styles.todayDivider} />
          <View style={styles.todayItem}>
            <View style={[styles.todayIcon, { backgroundColor: '#ef444415' }]}>
              <Ionicons name="flame" size={28} color="#ef4444" />
            </View>
            <Text style={styles.todayValue}>{dayStreak}</Text>
            <Text style={styles.todayLabel}>Day Streak</Text>
          </View>
          <View style={styles.todayDivider} />
          <View style={styles.todayItem}>
            <View style={[styles.todayIcon, { backgroundColor: '#8b5cf615' }]}>
              <Ionicons name="help-circle-outline" size={28} color="#8b5cf6" />
            </View>
            <Text style={styles.todayValue}>{todayQuizzesCompleted}</Text>
            <Text style={styles.todayLabel}>Quizzes Done</Text>
          </View>
        </View>
      </View>
    </View>
  );

  const StatsCard = ({ icon, value, label, color, onPress }) => (
    <TouchableOpacity 
      style={[styles.statsCard, { borderTopColor: color }]} 
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.statsIconContainer, { backgroundColor: color + '15' }]}>
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <Text style={styles.statsValue}>{value}</Text>
      <Text style={styles.statsLabel}>{label}</Text>
    </TouchableOpacity>
  );

  const OverallStats = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Overall Progress</Text>
      <View style={styles.statsGrid}>
        <StatsCard 
          icon="diamond" 
          value={points} 
          label="Total Points" 
          color="#ec4899" 
        />
        <StatsCard 
          icon="library-outline" 
          value={wordCount} 
          label="Total Words" 
          color="#06b6d4" 
        />
      </View>
    </View>
  );

  const TimeBasedStats = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Recent Activity</Text>
      <View style={styles.timeStatsContainer}>
        <View style={styles.timeStatCard}>
          <View style={styles.timeStatHeader}>
            <Ionicons name="calendar-outline" size={20} color="#f59e0b" />
            <Text style={styles.timeStatTitle}>This Week</Text>
          </View>
          <Text style={styles.timeStatValue}>{weeklyWords}</Text>
          <Text style={styles.timeStatLabel}>Words learned</Text>
        </View>
        
        <View style={styles.timeStatCard}>
          <View style={styles.timeStatHeader}>
            <Ionicons name="calendar" size={20} color="#8b5cf6" />
            <Text style={styles.timeStatTitle}>This Month</Text>
          </View>
          <View style={styles.monthStatsRow}>
            <View style={styles.monthStatItem}>
              <Text style={styles.monthStatValue}>{monthlyWords}</Text>
              <Text style={styles.monthStatLabel}>Words</Text>
            </View>
            <View style={styles.monthStatDivider} />
            <View style={styles.monthStatItem}>
              <Text style={styles.monthStatValue}>{monthlyQuizzes}</Text>
              <Text style={styles.monthStatLabel}>Quizzes</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );

  const QuickActions = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.actionsContainer}>
        <TouchableOpacity 
          style={[styles.actionButton, { backgroundColor: '#3b82f6' }]}
          onPress={() =>
            navigation.navigate('Main', {
              screen: 'AddWord',  
            })
          }
        >
          <Ionicons name="add-circle-outline" size={24} color="#ffffff" />
          <Text style={styles.actionButtonText}>Add Word</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.actionButton, { backgroundColor: '#8b5cf6' }]}
          onPress={() =>
            navigation.navigate('Main', {
              screen: 'Quiz',          
              params: { screen: 'OptionQuiz' }, 
            })
          }
        >
          <Ionicons name="play" size={24} color="#ffffff" />
          <Text style={styles.actionButtonText}>Take Quiz</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <Header />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading your progress...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      
      <Header />

      <ScrollView 
        showsVerticalScrollIndicator={false} 
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
      >
        <TodayStats />
        <OverallStats />
        <TimeBasedStats />
        <QuickActions />
      </ScrollView>
    </SafeAreaView>
  );
};

export default ProgressScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f9ff',
  },
  
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
  },
  headerSpacer: {
    width: 44,
  },

  content: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 30,
  },

  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6b7280',
    fontWeight: '500',
  },

  section: {
    paddingHorizontal: 20,
    marginTop: 24,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 16,
  },

  todayCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 24,
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
    borderLeftWidth: 5,
    borderLeftColor: '#3b82f6',
  },
  todayTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 20,
    textAlign: 'center',
  },
  todayGrid: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  todayItem: {
    flex: 1,
    alignItems: 'center',
  },
  todayIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  todayValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  todayLabel: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  todayDivider: {
    width: 1,
    height: 60,
    backgroundColor: '#e5e7eb',
    marginHorizontal: 15,
  },

  statsGrid: {
    flexDirection: 'row',
    gap: 14,
    justifyContent: 'space-between',
  },
  statsCard: {
    flex: 0,
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderTopWidth: 4,
  },
  statsIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statsValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  statsLabel: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
    textAlign: 'center',
  },

  timeStatsContainer: {
    gap: 16,
  },
  timeStatCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  timeStatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  timeStatTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginLeft: 8,
  },
  timeStatValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  timeStatLabel: {
    fontSize: 14,
    color: '#6b7280',
  },
  monthStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  monthStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  monthStatValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  monthStatLabel: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  monthStatDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#e5e7eb',
    marginHorizontal: 20,
  },

  actionsContainer: {
    flexDirection: 'row',
    gap: 14,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginLeft: 8,
  },
});