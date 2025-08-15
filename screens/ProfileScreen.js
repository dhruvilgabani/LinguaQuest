import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Switch,
  Alert,
  SafeAreaView,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { getAuth, onAuthStateChanged, signOut } from 'firebase/auth';
import { db } from '../firebaseConfig';
import { doc, getDoc, collection, onSnapshot } from 'firebase/firestore';

const ProfileScreen = ({ navigation }) => {

  const [userName, setUserName] = useState('Loading...');
  const [userEmail, setUserEmail] = useState('Loading...');
  const [wordCount, setWordCount] = useState(0);
  const [dayStreak, setDayStreak] = useState(0);
  const [points, setPoints] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [settings, setSettings] = useState({
    notifications: true,
    dailyReminder: true,
  });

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
        profileCardBackground: 'rgba(254, 243, 199, 0.9)',
        timeIcon: 'sunny',
        timeIconColor: '#F59E0B',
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
        profileCardBackground: 'rgba(219, 234, 254, 0.9)',
        timeIcon: 'partly-sunny',
        timeIconColor: '#facd7fff',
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
        profileCardBackground: 'rgba(15, 23, 42, 0.9)',
        timeIcon: 'moon',
        timeIconColor: '#facd7fff',
      };
    }
  };

  const toggleSetting = (key) => {
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    const unsubscribeFocus = navigation.addListener('focus', () => {
      setReloadKey((k) => k + 1);
    });
    return unsubscribeFocus;
  }, [navigation]);

  useEffect(() => {
    const auth = getAuth();
    let snapshotUnsubs = [];
    let isMounted = true;

    const stopAllSnapshots = () => {
      snapshotUnsubs.forEach((unsub) => {
        try {
          typeof unsub === 'function' && unsub();
        } catch {}
      });
      snapshotUnsubs = [];
    };

    const setupUserData = async (user) => {
      if (!isMounted) return;

      if (!user) {
        stopAllSnapshots();
        setUserName('Guest');
        setUserEmail('Signed out');
        setWordCount(0);
        setDayStreak(0);
        setPoints(0);
        setIsLoading(false);
        setAvatarUrl(null);
        return;
      }

      setIsLoading(true);
      const userId = user.uid;

      try {
        const userDocRef = doc(db, 'users', userId);
        const userSnap = await getDoc(userDocRef);

        if (!isMounted) return;

        let seed;
        if (userSnap.exists()) {
          const userData = userSnap.data();
          setUserName(userData.fullName || userData.email || user.email || 'User');
          setUserEmail(userData.email || user.email || 'No email');
          seed = userId || userData.email || user.email || 'default';
        } else {
          setUserName(user.displayName || user.email || 'User');
          setUserEmail(user.email || 'No email');
          seed = userId || user.email || 'default';
        }

        const url = `https://api.dicebear.com/9.x/initials/png?seed=${encodeURIComponent(seed)}`;
        setAvatarUrl(url);

        const onSnapshotError = (error, collectionName) => {
          console.log(`${collectionName} snapshot error:`, error);
          if (error?.code === 'permission-denied') {
            console.log(`Permission denied for ${collectionName}`);
          }
        };

        const unsubWords = onSnapshot(
          collection(db, 'users', userId, 'card_added'),
          (snapshot) => isMounted && setWordCount(snapshot.size),
          (error) => onSnapshotError(error, 'words')
        );

        const unsubPoints = onSnapshot(
          doc(db, 'users', userId, 'stats', 'points'),
          (snapshot) => {
            if (!isMounted) return;
            setPoints(snapshot.exists() ? snapshot.data().totalPoints || 0 : 0);
          },
          (error) => onSnapshotError(error, 'points')
        );

        const unsubStreaks = onSnapshot(
          doc(db, 'users', userId, 'stats', 'streaks'),
          (snapshot) => {
            if (!isMounted) return;
            setDayStreak(snapshot.exists() ? snapshot.data().dayStreak || 0 : 0);
          },
          (error) => onSnapshotError(error, 'streaks')
        );

        snapshotUnsubs = [unsubWords, unsubPoints, unsubStreaks];
        setIsLoading(false);
      } catch (error) {
        console.error('Error setting up user data:', error);
        setUserName('User');
        setUserEmail(user.email || 'No email');
        setIsLoading(false);
        setAvatarUrl(null);

        if (error?.code === 'permission-denied') {
          Alert.alert(
            'Permission Error',
            'Unable to load profile data. Please try logging out and back in.'
          );
        }
      }
    };

    const unsubAuth = onAuthStateChanged(auth, setupUserData);

    return () => {
      isMounted = false;
      unsubAuth();
      stopAllSnapshots();
    };
  }, [reloadKey]);

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await signOut(getAuth());
              navigation.reset({
                index: 0,
                routes: [{ name: 'SignIn' }],
              });
            } catch (error) {
              Alert.alert('Error', 'Failed to logout.');
            }
          },
        },
      ]
    );
  };

  const handleEditProfile = () => {
    const auth = getAuth();
    const user = auth.currentUser;
    navigation.navigate('EditProfile', {
      userName,
      userEmail,
      userId: user ? user.uid : null,
    });
  };

  const handleHelpSupport = () => {
    Alert.alert('Help & Support', 'Contact Dhruvil for assistance.');
  };

  const timeStyle = getTimeBasedStyle();

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle={timeStyle.statusBarStyle} backgroundColor="transparent" />
        <LinearGradient colors={timeStyle.gradientColors} style={styles.modernHeader}>
          <View style={styles.headerOverlay}>
            <View style={styles.headerContent}>
              <Text style={[styles.headerTitle, { color: timeStyle.textColor }]}>Profile</Text>
            </View>

            <View style={styles.profileCardBackground}>
              <View style={[styles.profileCard, { backgroundColor: timeStyle.profileCardBackground }]}>
                <View style={styles.profileImageWrapper}>
                  <Image
                    source={avatarUrl ? { uri: avatarUrl } : require('../assets/Dhruvil.png')}
                    style={styles.profileImage}
                    resizeMode="cover"
                  />
                  <View style={styles.onlineIndicator}>
                    <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                  </View>
                </View>

                <View style={styles.profileInfo}>
                  <View style={styles.profileHeader}>
                    <Text style={[styles.userName, { color: timeStyle.textColor }]}>Loading...</Text>
                    <Ionicons name={timeStyle.timeIcon} size={20} color={timeStyle.timeIconColor} />
                  </View>
                  <View style={[styles.userEmailBadge, { backgroundColor: timeStyle.textColor + '15' }]}>
                    <Ionicons name="mail" size={12} color={timeStyle.textColor + 'AA'} />
                    <Text style={[styles.userEmail, { color: timeStyle.textColor + 'AA' }]}>Loading...</Text>
                  </View>
                  <View style={styles.joinedInfo}>
                    <Ionicons name="calendar-outline" size={12} color={timeStyle.textColor + '99'} />
                    <Text style={[styles.joinedText, { color: timeStyle.textColor + '99' }]}>Member since 2025</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
          
          
          <View style={styles.decorativeElements}>
            <View style={[styles.floatingDot, { backgroundColor: timeStyle.textColor + '10' }]} />
            <View style={[styles.floatingDot2, { backgroundColor: timeStyle.textColor + '15' }]} />
            <View style={[styles.floatingDot3, { backgroundColor: timeStyle.textColor + '08' }]} />
          </View>
        </LinearGradient>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={timeStyle.statusBarStyle} backgroundColor="transparent" translucent />

      <ScrollView 
        style={styles.scrollView} 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <LinearGradient colors={timeStyle.gradientColors} style={styles.modernHeader}>
          <View style={styles.headerOverlay}>
            <View style={styles.headerContent}>
              <Text style={[styles.headerTitle, { color: timeStyle.textColor }]}>Profile</Text>
            </View>

            <View style={styles.profileCardBackground}>
              <View style={[styles.profileCard, { backgroundColor: timeStyle.profileCardBackground }]}>
                <View style={styles.profileImageWrapper}>
                  <Image
                    source={avatarUrl ? { uri: avatarUrl } : require('../assets/Dhruvil.png')}
                    style={styles.profileImage}
                    resizeMode="cover"
                  />
                  <View style={styles.onlineIndicator}>
                    <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                  </View>
                </View>

                <View style={styles.profileInfo}>
                  <View style={styles.profileHeader}>
                    <Text style={[styles.userName, { color: timeStyle.textColor }]}>{userName}</Text>
                    <Ionicons name={timeStyle.timeIcon} size={20} color={timeStyle.timeIconColor} />
                  </View>
                  <View style={[styles.userEmailBadge, { backgroundColor: timeStyle.textColor + '15' }]}>
                    <Ionicons name="mail" size={12} color={timeStyle.textColor + 'AA'} />
                    <Text style={[styles.userEmail, { color: timeStyle.textColor + 'AA' }]}>{userEmail}</Text>
                  </View>
                  <View style={styles.joinedInfo}>
                    <Ionicons name="calendar-outline" size={12} color={timeStyle.textColor + '99'} />
                    <Text style={[styles.joinedText, { color: timeStyle.textColor + '99' }]}>Member since 2025</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
          
          
          <View style={styles.decorativeElements}>
            <View style={[styles.floatingDot, { backgroundColor: timeStyle.textColor + '10' }]} />
            <View style={[styles.floatingDot2, { backgroundColor: timeStyle.textColor + '15' }]} />
            <View style={[styles.floatingDot3, { backgroundColor: timeStyle.textColor + '08' }]} />
          </View>
        </LinearGradient>

        <View style={styles.quickStatsContainer}>
          <View style={styles.quickStatCard}>
            <LinearGradient colors={['#06b6d4', '#0891b2']} style={styles.statGradient}>
              <Ionicons name="library" size={24} color="#FFFFFF" />
            </LinearGradient>
            <Text style={styles.quickStatNumber}>{wordCount.toLocaleString()}</Text>
            <Text style={styles.quickStatLabel}>Words</Text>
          </View>

          <View style={styles.quickStatCard}>
            <LinearGradient colors={['#ef4444', '#dc2626']} style={styles.statGradient}>
              <Ionicons name="flame" size={24} color="#FFFFFF" />
            </LinearGradient>
            <Text style={styles.quickStatNumber}>{dayStreak}</Text>
            <Text style={styles.quickStatLabel}>Day Streak</Text>
          </View>

          <View style={styles.quickStatCard}>
            <LinearGradient colors={['#ec4899', '#db2777']} style={styles.statGradient}>
              <Ionicons name="diamond" size={24} color="#FFFFFF" />
            </LinearGradient>
            <Text style={styles.quickStatNumber}>{points.toLocaleString()}</Text>
            <Text style={styles.quickStatLabel}>Points</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preferences</Text>
          
          <View style={styles.preferencesCard}>
            <View style={styles.preferenceItem}>
              <View style={styles.preferenceLeft}>
                <View style={styles.preferenceIcon}>
                  <Ionicons name="notifications" size={18} color="#3B82F6" />
                </View>
                <View>
                  <Text style={styles.preferenceTitle}>Push Notifications</Text>
                </View>
              </View>
              <Switch
                value={settings.notifications}
                onValueChange={() => toggleSetting('notifications')}
                trackColor={{ false: '#E2E8F0', true: '#BFDBFE' }}
                thumbColor={settings.notifications ? '#3B82F6' : '#F8FAFC'}
                ios_backgroundColor="#E2E8F0"
              />
            </View>

            <View style={styles.preferenceDivider} />

            <View style={styles.preferenceItem}>
              <View style={styles.preferenceLeft}>
                <View style={styles.preferenceIcon}>
                  <Ionicons name="alarm" size={18} color="#F59E0B" />
                </View>
                <View>
                  <Text style={styles.preferenceTitle}>Daily Reminders</Text>
                </View>
              </View>
              <Switch
                value={settings.dailyReminder}
                onValueChange={() => toggleSetting('dailyReminder')}
                trackColor={{ false: '#E2E8F0', true: '#FEF3C7' }}
                thumbColor={settings.dailyReminder ? '#F59E0B' : '#F8FAFC'}
                ios_backgroundColor="#E2E8F0"
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          
          <View style={styles.actionsCard}>
            <TouchableOpacity style={styles.actionItem} onPress={handleEditProfile}>
              <View style={styles.actionLeft}>
                <View style={[styles.actionIcon, { backgroundColor: '#EFF6FF' }]}>
                  <Ionicons name="person" size={18} color="#3B82F6" />
                </View>
                <View>
                  <Text style={styles.actionTitle}>Edit Profile</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>

            <View style={styles.actionDivider} />

            <TouchableOpacity style={styles.actionItem} onPress={handleHelpSupport}>
              <View style={styles.actionLeft}>
                <View style={[styles.actionIcon, { backgroundColor: '#F0FDF4' }]}>
                  <Ionicons name="help-circle" size={18} color="#10B981" />
                </View>
                <View>
                  <Text style={styles.actionTitle}>Help & Support</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>

            <View style={styles.actionDivider} />

            <TouchableOpacity style={styles.actionItem} onPress={handleLogout}>
              <View style={styles.actionLeft}>
                <View style={[styles.actionIcon, { backgroundColor: '#FEF2F2' }]}>
                  <Ionicons name="log-out" size={18} color="#EF4444" />
                </View>
                <View>
                  <Text style={[styles.actionTitle, { color: '#EF4444' }]}>Sign Out</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#EF4444" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#f0f9ff' 
  },
  
  loadingContainer: { 
    flex: 1,
  },
  loadingOverlay: {
    flex: 1,
    justifyContent: 'center', 
    alignItems: 'center',
    gap: 20,
  },
  loadingSpinner: {
    padding: 20,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  loadingText: { 
    fontSize: 16, 
    fontWeight: '500' 
  },
  
  // Modern Header Styles (matching HomeScreen)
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
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 32,
  },
  
  headerTitle: { 
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  
  // Decorative Elements (matching HomeScreen)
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
  
  profileCardBackground: {
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 20,
    overflow: 'hidden',
  },
  profileImageWrapper: {
    position: 'relative',
    marginRight: 16,
  },
  profileImage: {
    width: 70, 
    height: 70, 
    borderRadius: 35,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    flex: 1,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  userName: { 
    fontSize: 20, 
    fontWeight: '700', 
    letterSpacing: -0.3,
    flex: 1,
  },
  userEmailBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginBottom: 4,
    gap: 4,
  },
  userEmail: {
    fontSize: 12, 
    fontWeight: '500',
  },
  joinedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  joinedText: {
    fontSize: 11,
    fontWeight: '500',
  },
  
  scrollView: { 
    flex: 1,
    marginTop: 0,
  },
  scrollContent: { 
    paddingTop: 0,
  },
  
  quickStatsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    marginTop: 24,
    marginBottom: 32,
    gap: 12,
  },
  quickStatCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  statGradient: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  quickStatNumber: { 
    fontSize: 18, 
    fontWeight: '700', 
    color: '#0F172A', 
    marginBottom: 4,
    letterSpacing: -0.3
  },
  quickStatLabel: { 
    fontSize: 12, 
    color: '#64748B', 
    fontWeight: '500',
  },
  
  section: { 
    marginBottom: 24 
  },
  sectionTitle: { 
    fontSize: 18, 
    fontWeight: '700', 
    color: '#0F172A',
    marginHorizontal: 24,
    marginBottom: 16,
    letterSpacing: -0.3
  },
  
  preferencesCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 24,
    borderRadius: 16,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  preferenceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  preferenceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  preferenceIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  preferenceTitle: { 
    fontSize: 16, 
    fontWeight: '600', 
    color: '#0F172A',
  },
  preferenceDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 16,
  },
  
  actionsCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 24,
    borderRadius: 16,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  actionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  actionTitle: { 
    fontSize: 16, 
    fontWeight: '600', 
    color: '#0F172A',
  },
  actionDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 16,
  },
});

export default ProfileScreen;