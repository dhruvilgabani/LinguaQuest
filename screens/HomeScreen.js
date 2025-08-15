  import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { getAuth } from 'firebase/auth';
import { db } from '../firebaseConfig';
import { doc, getDoc, collection, onSnapshot, setDoc, updateDoc, increment as fbIncrement, query, orderBy, limit, where } from 'firebase/firestore';

const HomeScreen = ({ navigation }) => {
  const [userName, setUserName] = useState('...');
  const [wordCount, setWordCount] = useState(0);
  const [dayStreak, setDayStreak] = useState(0);
  const [points, setPoints] = useState(0);
  const [challenges, setChallenges] = useState([]);
  const [todayWordsAdded, setTodayWordsAdded] = useState(0);
  const [todayQuizzesCompleted, setTodayQuizzesCompleted] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const getTodayString = () => new Date().toDateString();

  const getTimeBasedStyle = () => {
    const hour = new Date().getHours();
    
    if (hour >= 5 && hour < 12) {
      return {
        greeting: 'Good morning',
        emoji: '☀️',
        gradientColors: ['#FEF3C7', '#FDE68A', '#F59E0B'],
        textColor: '#92400E',
        subTextColor: '#A16207',
        statusBarStyle: 'dark-content',
        iconColor: '#D97706',
        cardOverlay: 'rgba(254, 243, 199, 0.8)',
      };
    } else if (hour >= 12 && hour < 17) {
      return {
        greeting: 'Good afternoon',
        emoji: '🌤️',
        gradientColors: ['#DBEAFE', '#d7e6f8ff', '#c9d9f3ff'],
        textColor: '#1E40AF',
        subTextColor: '#2563EB',
        statusBarStyle: 'dark-content',
        iconColor: '#3B82F6',
        cardOverlay: 'rgba(219, 234, 254, 0.8)',
      };
    } else {
      return {
        greeting: hour >= 17 && hour < 21 ? 'Good evening' : 'Good night',
        emoji: hour >= 17 && hour < 21 ? '🌆' : '🌙',
        gradientColors: ['#312E81', '#1E1B4B', '#0F172A'],
        textColor: '#F8FAFC',
        subTextColor: '#E2E8F0',
        statusBarStyle: 'light-content',
        iconColor: '#F8FAFC',
        cardOverlay: 'rgba(15, 23, 42, 0.8)',
      };
    }
  };

  const initializeDailyChallenges = async (userId) => {
    try {
      const today = getTodayString();
      const challengesRef = doc(db, 'users', userId, 'challenges', today);
      const newChallenges = [
        { id: 'add_words', title: 'Add 2 New Words', target: 2, current: 0, reward: 100, completed: false, type: 'words' },
        { 
          id: 'complete_quiz',
          title: 'Complete 2 Quizzes',
          target: 2,
          current: 0,
          reward: 100,
          completed: false,
          type: 'quiz',
          byType: { multiple_choice: 0, pronunciation: 0 }
        },
      ];
      await setDoc(challengesRef, { challenges: newChallenges, date: today, createdAt: new Date() });
      setChallenges(newChallenges);
    } catch (error) {
      console.error('Error initializing daily challenges:', error);
    }
  };

  const updateChallengeProgress = async (userId, challengeType, step = 1) => {
    try {
      const today = getTodayString();
      const challengesRef = doc(db, 'users', userId, 'challenges', today);
      const challengesDoc = await getDoc(challengesRef);

      if (challengesDoc.exists()) {
        const data = challengesDoc.data();
        const updatedChallenges = data.challenges.map((challenge) => {
          if (challenge.type === challengeType && !challenge.completed) {
            const newCurrent = Math.min((challenge.current || 0) + step, challenge.target);
            const isCompleted = newCurrent >= challenge.target;
            if (isCompleted && !challenge.completed) {
              awardPoints(userId, challenge.reward);
            }
            return { ...challenge, current: newCurrent, completed: isCompleted };
          }
          return challenge;
        });

        await updateDoc(challengesRef, { challenges: updatedChallenges, updatedAt: new Date() });
        setChallenges(updatedChallenges);
      }
    } catch (error) {
      console.error('Error updating challenge progress:', error);
    }
  };

  const awardPoints = async (userId, pointsToAdd) => {
    const userStatsRef = doc(db, 'users', userId, 'stats', 'points');
    try {
      await updateDoc(userStatsRef, { totalPoints: fbIncrement(pointsToAdd), updatedAt: new Date() });
    } catch (error) {
      if (error.code === 'not-found') {
        await setDoc(userStatsRef, { totalPoints: pointsToAdd, createdAt: new Date(), updatedAt: new Date() });
      } else {
        console.error('Error updating points:', error);
      }
    }
  };

  const updateDayStreak = async (userId) => {
    try {
      const userStatsRef = doc(db, 'users', userId, 'stats', 'streaks');
      const userStatsDoc = await getDoc(userStatsRef);

      const today = new Date();
      const todayString = today.toDateString();

      if (userStatsDoc.exists()) {
        const data = userStatsDoc.data();
        const lastActivity = data.lastActivityDate;
        const currentStreak = data.dayStreak || 0;

        if (lastActivity === todayString) {
          setDayStreak(currentStreak);
          return;
        }

        const lastDate = new Date(lastActivity);
        const daysDiff = Math.floor((today - lastDate) / (1000 * 60 * 60 * 24));

        let newStreak;
        if (daysDiff === 1) newStreak = currentStreak + 1;
        else if (daysDiff > 1) newStreak = 1;
        else newStreak = currentStreak;

        await updateDoc(userStatsRef, { dayStreak: newStreak, lastActivityDate: todayString, updatedAt: new Date() });
        setDayStreak(newStreak);
      } else {
        const initialStreak = 1;
        await setDoc(userStatsRef, { dayStreak: initialStreak, lastActivityDate: todayString, createdAt: new Date(), updatedAt: new Date() });
        setDayStreak(initialStreak);
      }
    } catch (error) {
      console.error('Error updating day streak:', error);
      setDayStreak(0);
    }
  };

  const trackTodayActivity = (userId) => {
    const today = getTodayString();

    const wordsColRef = collection(db, 'users', userId, 'card_added');
    const unsubscribeWords = onSnapshot(wordsColRef, (wordsSnapshot) => {
      let todayWords = 0;
      wordsSnapshot.forEach((d) => {
        const data = d.data();
        if (data.createdAt && data.createdAt.toDate) {
          const wordDate = data.createdAt.toDate().toDateString();
          if (wordDate === today) todayWords++;
        }
      });

      if (todayWords > todayWordsAdded) {
        const newWords = todayWords - todayWordsAdded;
        updateChallengeProgress(userId, 'words', newWords);
        setTodayWordsAdded(todayWords);
      }
    });

    const quizColRef = collection(db, 'users', userId, 'quiz_completions');
    const unsubscribeQuiz = onSnapshot(quizColRef, (quizSnapshot) => {
      let todayQuizzes = 0;
      quizSnapshot.forEach((d) => {
        const data = d.data();
        if (data.completedAt && data.completedAt.toDate) {
          const quizDate = data.completedAt.toDate().toDateString();
          if (quizDate === today) todayQuizzes++;
        }
      });

      setTodayQuizzesCompleted(todayQuizzes);
    });

    return () => {
      unsubscribeWords();
      unsubscribeQuiz();
    };
  };

  const loadNotifications = (userId) => {
    try {
      const notificationsQuery = query(
        collection(db, 'notifications'),
        where('status', '==', 'active'),
        orderBy('createdAt', 'desc'),
        limit(10)
      );

      const unsubscribe = onSnapshot(notificationsQuery, (snapshot) => {
        const notificationsList = [];
        snapshot.forEach((doc) => {
          const notification = { id: doc.id, ...doc.data() };
          notificationsList.push(notification);
        });
        setNotifications(notificationsList);

        const unreadNotifications = notificationsList.filter(notification => 
          !notification.readBy || !notification.readBy.includes(userId)
        );
        setUnreadCount(unreadNotifications.length);
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error loading notifications:', error);
      return () => {};
    }
  };

  const markNotificationAsRead = async (notificationId, userId) => {
    try {
      const notificationRef = doc(db, 'notifications', notificationId);
      const notificationDoc = await getDoc(notificationRef);
      
      if (notificationDoc.exists()) {
        const data = notificationDoc.data();
        const readBy = data.readBy || [];
        
        if (!readBy.includes(userId)) {
          readBy.push(userId);
          await updateDoc(notificationRef, { 
            readBy,
            updatedAt: new Date()
          });
        }
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async (userId) => {
    try {
      const unreadNotifications = notifications.filter(notification => 
        !notification.readBy || !notification.readBy.includes(userId)
      );

      for (const notification of unreadNotifications) {
        await markNotificationAsRead(notification.id, userId);
      }
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  const showNotificationsModal = (userId) => {
    if (notifications.length === 0) {
      Alert.alert('No Notifications', 'You have no notifications at the moment.');
      return;
    }

    const notificationText = notifications
      .slice(0, 5)
      .map((notif, index) => `${index + 1}. ${notif.title}\n   ${notif.message}`)
      .join('\n\n');

    Alert.alert(
      `Notifications (${notifications.length})`,
      notificationText,
      [
        {
          text: 'Mark All Read',
          onPress: () => markAllAsRead(userId),
          style: 'default'
        },
        {
          text: 'Close',
          style: 'cancel'
        }
      ],
      { cancelable: true }
    );
  };

  const handleChallengePress = (challenge) => {
    if (challenge.completed) return;
    
    if (challenge.type === 'words') {
      navigation.navigate('AddWord');
    } else if (challenge.type === 'quiz') {
      navigation.navigate('Quiz');
    }
  };

  useEffect(() => {
    const authInstance = getAuth();
    const currentUser = authInstance.currentUser;
    if (!currentUser) return;

    const userId = currentUser.uid;

    const userDocRef = doc(db, 'users', userId);
    getDoc(userDocRef).then((userDoc) => {
      if (userDoc.exists()) {
        setUserName(userDoc.data().fullName || userDoc.data().email || 'User');
      } else {
        setUserName('User');
      }
    });

    updateDayStreak(userId);
    initializeDailyChallenges(userId);

    const wordsColRef = collection(db, 'users', userId, 'card_added');
    const unsubscribeWordCount = onSnapshot(wordsColRef, (wordsSnapshot) => setWordCount(wordsSnapshot.size));

    const pointsRef = doc(db, 'users', userId, 'stats', 'points');
    const unsubscribePoints = onSnapshot(pointsRef, (pointsDoc) => {
      if (pointsDoc.exists()) setPoints(pointsDoc.data().totalPoints || 0);
    });

    const userStatsRef = doc(db, 'users', userId, 'stats', 'streaks');
    const unsubscribeStats = onSnapshot(userStatsRef, (statsDoc) => {
      if (statsDoc.exists()) setDayStreak(statsDoc.data().dayStreak || 0);
    });

    const today = getTodayString();
    const challengesRef = doc(db, 'users', userId, 'challenges', today);
    const unsubscribeChallenges = onSnapshot(challengesRef, (challengesDoc) => {
      if (challengesDoc.exists()) setChallenges(challengesDoc.data().challenges || []);
    });

    const unsubscribeActivity = trackTodayActivity(userId);
    const unsubscribeNotifications = loadNotifications(userId);

    return () => {
      unsubscribeWordCount();
      unsubscribePoints();
      unsubscribeStats();
      unsubscribeChallenges();
      unsubscribeActivity();
      unsubscribeNotifications();
    };
  }, []);

  const quickActions = [
    { id: 'progress', title: 'View Progress', icon: 'trending-up-outline', color: '#06b6d4', onPress: () => navigation.navigate('Progress') },
    { id: 'vouchers', title: 'Exchange Points', icon: 'gift-outline', color: '#ec4899', onPress: () => navigation.navigate('VoucherExchange') },
  ];

  const timeStyle = getTimeBasedStyle();

  const StatCard = ({ icon, value, label, color }) => (
    <View style={[styles.statCard, { borderTopColor: color }]}>
      <View style={[styles.statIconContainer, { backgroundColor: color + '15' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  const QuickActionCard = ({ item }) => (
    <TouchableOpacity style={styles.quickActionCard} onPress={item.onPress} activeOpacity={0.7}>
      <View style={[styles.quickActionIconWrapper, { backgroundColor: item.color + '15' }]}>
        <Ionicons name={item.icon} size={20} color={item.color} />
      </View>
      <Text style={styles.quickActionTitle}>{item.title}</Text>
    </TouchableOpacity>
  );

  const ChallengeCard = ({ challenge }) => {
    const progressPercentage = (challenge.current / challenge.target) * 100;
    const isClickable = !challenge.completed;
    
    return (
      <TouchableOpacity 
        style={[styles.challengeItem, isClickable && styles.challengeItemClickable]}
        onPress={() => handleChallengePress(challenge)}
        activeOpacity={isClickable ? 0.7 : 1}
        disabled={!isClickable}
      >
        <View style={[styles.challengeDot, { backgroundColor: challenge.completed ? '#10b981' : '#f59e0b' }]} />
        <View style={styles.challengeContent}>
          <View style={styles.challengeHeader}>
            <Text style={styles.challengeText}>{challenge.title}</Text>
            {isClickable && (
              <Ionicons 
                name="chevron-forward-outline" 
                size={16} 
                color="#6b7280" 
                style={styles.challengeArrow}
              />
            )}
          </View>
          <Text style={styles.challengeReward}>Reward: +{challenge.reward} points</Text>
          <View style={styles.challengeProgress}>
            <View style={[styles.challengeProgressFill, { width: `${Math.min(progressPercentage, 100)}%` }]} />
          </View>
          <Text style={styles.challengeProgressText}>{challenge.current}/{challenge.target} completed</Text>
        </View>
        <View style={[styles.challengeStatus, { backgroundColor: challenge.completed ? '#10b981' : '#f3f4f6' }]}>
          <Text style={[styles.challengeStatusText, { color: challenge.completed ? '#ffffff' : '#6b7280' }]}>
            {challenge.completed ? '✓' : '○'}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={timeStyle.statusBarStyle} backgroundColor="transparent" translucent />
      <ScrollView showsVerticalScrollIndicator={false}>
        
        
        <LinearGradient colors={timeStyle.gradientColors} style={styles.modernHeader}>
          <View style={styles.headerOverlay}>
            
            <View style={styles.headerContent}>
              <View style={styles.headerLeft}>
                <View style={styles.greetingRow}>
                  <Text style={[styles.greetingText, { color: timeStyle.textColor }]}>
                    {timeStyle.greeting}
                  </Text>
                  <Text style={[styles.greetingEmoji, { color: timeStyle.textColor }]}>
                    {timeStyle.emoji}
                  </Text>
                </View>
                <Text style={[styles.userNameText, { color: timeStyle.textColor }]}>
                  {userName}
                </Text>
                <Text style={[styles.motivationText, { color: timeStyle.subTextColor }]}>
                  Ready to learn something new today?
                </Text>
              </View>
              
              <TouchableOpacity 
                style={[styles.modernNotificationButton, { 
                  backgroundColor: timeStyle.cardOverlay,
                  borderColor: timeStyle.textColor + '20'
                }]} 
                onPress={() => navigation.navigate('Notification')}
                activeOpacity={0.8}
              >
                <Ionicons 
                  name={unreadCount > 0 ? "notifications" : "notifications-outline"} 
                  size={22} 
                  color={timeStyle.iconColor} 
                />
                {unreadCount > 0 && (
                  <View style={styles.modernBadge}>
                    <Text style={styles.modernBadgeText}>
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>


          </View>
          
          
          <View style={styles.decorativeElements}>
            <View style={[styles.floatingDot, { backgroundColor: timeStyle.textColor + '10' }]} />
            <View style={[styles.floatingDot2, { backgroundColor: timeStyle.textColor + '15' }]} />
            <View style={[styles.floatingDot3, { backgroundColor: timeStyle.textColor + '08' }]} />
          </View>
        </LinearGradient>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your Progress</Text>
          <View style={styles.statsRow}>
            <StatCard icon="flame" value={dayStreak} label="Day Streak" color="#ef4444" />
            <StatCard icon="diamond" value={points} label="Points" color="#ec4899" />
            <StatCard icon="book-outline" value={wordCount} label="Words" color="#06b6d4" />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.quickActionsRow}>
            {quickActions.map((item) => (
              <QuickActionCard key={item.id} item={item} />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily Challenges</Text>
          <View style={styles.challengesCard}>
            {challenges.length > 0 ? (
              challenges.map((ch, index) => (
                <View key={ch.id}>
                  <ChallengeCard challenge={ch} />
                  {index < challenges.length - 1 && <View style={styles.challengeSeparator} />}
                </View>
              ))
            ) : (
              <Text style={styles.noChallengesText}>Loading today's challenges...</Text>
            )}
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

export default HomeScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f9ff' },
  
  // Modern Header Styles
  modernHeader: {
    paddingTop: 20,
    paddingBottom: 32,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 12,
  },
  
  headerOverlay: {
    paddingHorizontal: 24,
    paddingVertical: 1,
  },
  
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingTop: 10,
  },
  
  headerLeft: {
    flex: 1,
    alignItems: 'flex-start',
  },
  
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  
  greetingText: {
    fontSize: 16,
    fontWeight: '500',
    opacity: 0.9,
    letterSpacing: 0.3,
  },
  
  greetingEmoji: {
    fontSize: 20,
  },
  
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  
  userNameText: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  
  motivationText: {
    fontSize: 14,
    fontWeight: '500',
    opacity: 0.8,
    letterSpacing: 0.2,
    lineHeight: 20,
  },
  
  greetingEmoji: {
    fontSize: 24,
  },
  
  modernNotificationButton: {
    position: 'absolute',
    top: 20,
    right: 1,
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    backdropFilter: 'blur(10px)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  
  modernBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#EF4444',
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#ffffff',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 6,
  },
  
  modernBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 2,
    letterSpacing: 0.2,
  },
  

  
  // Decorative Elements
  decorativeElements: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'none',
  },
  
  floatingDot: {
    position: 'absolute',
    top: 30,
    right: 80,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  
  floatingDot2: {
    position: 'absolute',
    top: 60,
    right: 40,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  
  floatingDot3: {
    position: 'absolute',
    bottom: 40,
    left: 30,
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  section: { paddingTop: 28 },
  sectionTitle: { fontSize: 22, fontWeight: '700', color: '#111827', marginBottom: 18, paddingHorizontal: 20 },
  statsRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 14, flexWrap: 'wrap' },

  statCard: {
    flex: 1, minWidth: '22%', backgroundColor: '#ffffff', paddingVertical: 22, paddingHorizontal: 16,
    borderRadius: 16, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 5,
    borderTopWidth: 4,
  },
  statIconContainer: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  statValue: { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 4 },
  statLabel: { fontSize: 13, color: '#6b7280', fontWeight: '600', textAlign: 'center' },

  quickActionsRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 14 },
  quickActionCard: {
    flex: 1, backgroundColor: '#ffffff', paddingVertical: 20, paddingHorizontal: 16,
    borderRadius: 16, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 8, elevation: 4,
  },
  quickActionIconWrapper: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  quickActionTitle: { fontSize: 14, color: '#374151', fontWeight: '600', textAlign: 'center' },

  challengesCard: {
    backgroundColor: '#ffffff', marginHorizontal: 20, padding: 20, borderRadius: 20, shadowColor: '#f59e0b',
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 12, elevation: 6,
    borderLeftWidth: 5, borderLeftColor: '#f59e0b',
  },
  challengeItem: { 
    flexDirection: 'row', 
    alignItems: 'flex-start', 
    paddingVertical: 16,
  },
  challengeItemClickable: {
    backgroundColor: '#fafafa',
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  challengeSeparator: { height: 1, backgroundColor: '#f3f4f6', marginVertical: 8 },
  challengeDot: { width: 12, height: 12, borderRadius: 6, marginRight: 16, marginTop: 4 },
  challengeContent: { flex: 1 },
  challengeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  challengeText: { 
    fontSize: 16, 
    color: '#374151', 
    fontWeight: '600', 
    marginBottom: 4,
    flex: 1,
  },
  challengeArrow: {
    marginLeft: 8,
  },
  challengeReward: { fontSize: 14, color: '#ec4899', fontWeight: '600', marginBottom: 8 },
  challengeProgress: { height: 4, backgroundColor: '#e5e7eb', borderRadius: 2, marginBottom: 4, overflow: 'hidden' },
  challengeProgressFill: { height: '100%', backgroundColor: '#10b981', borderRadius: 2 },
  challengeProgressText: { fontSize: 12, color: '#6b7280', fontWeight: '500' },
  challengeStatus: { 
    backgroundColor: '#f3f4f6', 
    paddingHorizontal: 8, 
    paddingVertical: 8, 
    borderRadius: 16, 
    marginLeft: 12,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center'
  },
  challengeStatusText: { fontSize: 14, fontWeight: '600' },
  noChallengesText: { fontSize: 16, color: '#6b7280', textAlign: 'center', fontStyle: 'italic' },
});