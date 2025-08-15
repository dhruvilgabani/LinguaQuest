import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  FlatList,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../../firebaseConfig';
import { signOut } from 'firebase/auth';
import {
  collection,
  query,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  orderBy,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';

const AdminScreen = ({ navigation }) => {
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);

  const [showUserModal, setShowUserModal] = useState(false);
  const [showActionModal, setShowActionModal] = useState(false);

  const [isAdmin, setIsAdmin] = useState(false);
  const [sortFilter, setSortFilter] = useState('total');
  const [showSortModal, setShowSortModal] = useState(false);

  const [adminStats, setAdminStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    bannedUsers: 0,
    newUsersToday: 0,
  });

  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [notificationTitle, setNotificationTitle] = useState('');
  const [notificationMessage, setNotificationMessage] = useState('');
  const [notificationType, setNotificationType] = useState('general');
  const [sendingNotification, setSendingNotification] = useState(false);

  const [actionType, setActionType] = useState(''); // 'lock' | 'unlock'
  const [actionReason, setActionReason] = useState('');

  const currentUser = auth.currentUser;

  const formatDate = (timestamp) => {
    if (!timestamp) return 'Never';
    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      if (isNaN(date?.getTime())) return 'Never';
      return date.toLocaleDateString();
    } catch {
      return 'Never';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Lock':
        return '#ef4444';
      case 'active':
      default:
        return '#10b981';
    }
  };

  useEffect(() => {
    const checkAdminStatus = async () => {
      if (!currentUser) {
        Alert.alert('Not signed in', 'Please sign in again.', [
          { text: 'OK', onPress: () => navigation.reset({ index: 0, routes: [{ name: 'SignIn' }] }) },
        ]);
        return;
      }
      try {
        const meSnap = await getDoc(doc(db, 'users', currentUser.uid));
        const role = meSnap.exists() ? meSnap.data()?.role : 'user';
        if (role === 'admin') {
          setIsAdmin(true);
        } else {
          Alert.alert('Access Denied', 'You do not have admin privileges.', [
            { text: 'OK', onPress: () => navigation.reset({ index: 0, routes: [{ name: 'Home' }] }) },
          ]);
        }
      } catch (e) {
        console.warn('Error checking role:', e?.code || e);
        Alert.alert('Error', 'Failed to verify admin access.', [
          { text: 'OK', onPress: () => navigation.reset({ index: 0, routes: [{ name: 'Home' }] }) },
        ]);
      }
    };
    checkAdminStatus();
  }, [currentUser, navigation]);

  useEffect(() => {
    if (!isAdmin) return;

    const loadUsers = async () => {
      try {
        setLoading(true);
        const usersQuery = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
        const usersSnapshot = await getDocs(usersQuery);

        const usersData = [];
        const today = new Date().toDateString();
        let activeCount = 0;
        let bannedCount = 0;
        let newTodayCount = 0;

        for (const userDoc of usersSnapshot.docs) {
          const base = { id: userDoc.id, ...userDoc.data() };
          const userData = { ...base };

          // stats (points / streaks)
          try {
            const [pointsDoc, streaksDoc] = await Promise.all([
              getDoc(doc(db, 'users', userDoc.id, 'stats', 'points')),
              getDoc(doc(db, 'users', userDoc.id, 'stats', 'streaks')),
            ]);
            userData.points = pointsDoc.exists() ? pointsDoc.data().totalPoints || 0 : 0;
            userData.streak = streaksDoc.exists() ? streaksDoc.data().dayStreak || 0 : 0;
            userData.lastActivity = streaksDoc.exists() ? streaksDoc.data().lastActivityDate : null;
          } catch {
            userData.points = 0;
            userData.streak = 0;
            userData.lastActivity = null;
          }

          // words count
          try {
            const wordsSnapshot = await getDocs(collection(db, 'users', userDoc.id, 'card_added'));
            userData.wordCount = wordsSnapshot.size;
          } catch {
            userData.wordCount = 0;
          }

          if (userData.status === 'active' || !userData.status) activeCount++;
          if (userData.status === 'Lock') bannedCount++;
          if (userData.createdAt && userData.createdAt.toDate?.()?.toDateString() === today) {
            newTodayCount++;
          }

          usersData.push(userData);
        }

        setUsers(usersData);
        setFilteredUsers(usersData);
        setAdminStats({
          totalUsers: usersData.length,
          activeUsers: activeCount,
          bannedUsers: bannedCount,
          newUsersToday: newTodayCount,
        });
      } catch (error) {
        console.error('Error loading users:', error);
        Alert.alert('Error', 'Failed to load users data.');
      } finally {
        setLoading(false);
      }
    };

    loadUsers();
  }, [isAdmin]);

  useEffect(() => {
    let filtered = [...users];

    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (u) =>
          u.fullName?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.id.toLowerCase().includes(q)
      );
    }

    switch (sortFilter) {
      case 'active':
        filtered = filtered.filter((u) => u.status === 'active' || !u.status);
        break;
      case 'locked':
        filtered = filtered.filter((u) => u.status === 'Lock');
        break;
      case 'newToday': {
        const today = new Date().toDateString();
        filtered = filtered.filter(
          (u) => u.createdAt && u.createdAt.toDate?.()?.toDateString() === today
        );
        break;
      }
      case 'user':
        filtered = filtered.filter((u) => u.role !== 'admin');
        break;
      case 'admin':
        filtered = filtered.filter((u) => u.role === 'admin');
        break;
      case 'total':
      default:
        break;
    }

    setFilteredUsers(filtered);
  }, [searchQuery, users, sortFilter]);

  const StatCard = ({ icon, value, label, color }) => (
    <View style={[styles.statCard, { borderTopColor: color }]}>
      <View style={[styles.statIconContainer, { backgroundColor: color + '15' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  const UserCard = ({ user }) => (
    <TouchableOpacity style={styles.userCard} onPress={() => openUserDetails(user)} activeOpacity={0.7}>
      <View style={styles.userHeader}>
        <View style={styles.userInfo}>
          <View style={styles.userNameRow}>
            <Text style={styles.userName}>{user.fullName || 'No Name'}</Text>
            {user.role === 'admin' ? (
              <View style={styles.adminBadge}>
                <Text style={styles.adminBadgeText}>Admin</Text>
              </View>
            ) : (
              <View style={styles.userBadge}>
                <Text style={styles.userBadgeText}>User</Text>
              </View>
            )}
          </View>
          <Text style={styles.userEmail}>{user.email}</Text>
        </View>

        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(user.status || 'active') }]}>
          <Text style={styles.statusText}>{user.status === 'Lock' ? 'Lock' : 'Active'}</Text>
        </View>
      </View>

      {user.role !== 'admin' && (
        <View style={styles.userQuickStats}>
          <Text style={styles.userQuickStat}>
            <Text style={styles.statNumber}>{user.points}</Text> pts
          </Text>
          <Text style={styles.userQuickStat}>
            <Text style={styles.statNumber}>{user.streak}</Text> streak
          </Text>
          <Text style={styles.userQuickStat}>
            <Text style={styles.statNumber}>{user.wordCount}</Text> words
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );

  const openUserDetails = async (user) => {
    setSelectedUser(null);
    try {
      const userDocRef = doc(db, 'users', user.id);
      const latest = await getDoc(userDocRef);
      const merged = latest.exists() ? { id: latest.id, ...latest.data() } : { ...user };

      try {
        const [pointsDoc, streaksDoc] = await Promise.all([
          getDoc(doc(db, 'users', user.id, 'stats', 'points')),
          getDoc(doc(db, 'users', user.id, 'stats', 'streaks')),
        ]);
        merged.points = pointsDoc.exists() ? pointsDoc.data().totalPoints || 0 : user.points || 0;
        merged.streak = streaksDoc.exists() ? streaksDoc.data().dayStreak || 0 : user.streak || 0;
        merged.lastActivity = streaksDoc.exists() ? streaksDoc.data().lastActivityDate : user.lastActivity ?? null;
      } catch {}

      try {
        const [cardsSnapshot, quizzesSnapshot] = await Promise.all([
          getDocs(collection(db, 'users', user.id, 'card_added')),
          getDocs(collection(db, 'users', user.id, 'quiz_completions')),
        ]);
        merged.totalWords = cardsSnapshot.size;
        merged.totalQuizzes = quizzesSnapshot.size;
      } catch {
        merged.totalWords = merged.totalWords ?? user.wordCount ?? 0;
        merged.totalQuizzes = merged.totalQuizzes ?? 0;
      }

      setSelectedUser(merged);
    } catch (error) {
      console.error('Error loading user details:', error);
      setSelectedUser(user);
    }
    setShowUserModal(true);
  };

  const openActionModal = (type) => {
    setActionType(type);
    setActionReason('');
    setShowUserModal(false);
    setShowActionModal(true);
  };

  const logAdminAction = async (action, reason) => {
    try {
      await addDoc(collection(db, 'admin_logs'), {
        adminId: currentUser?.uid || null,
        adminEmail: currentUser?.email || null,
        action,
        reason,
        targetUserId: selectedUser?.id || null,
        targetUserEmail: selectedUser?.email || null,
        timestamp: serverTimestamp(),
      });
    } catch (error) {
      console.error('Error logging admin action:', error);
    }
  };

  const refreshUserData = async (userId) => {
    try {
      const userDocRef = doc(db, 'users', userId);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists()) {
        const updatedUserData = { id: userDoc.id, ...userDoc.data() };

        try {
          const [pointsDoc, streaksDoc] = await Promise.all([
            getDoc(doc(db, 'users', userId, 'stats', 'points')),
            getDoc(doc(db, 'users', userId, 'stats', 'streaks')),
          ]);
          updatedUserData.points = pointsDoc.exists() ? pointsDoc.data().totalPoints || 0 : 0;
          updatedUserData.streak = streaksDoc.exists() ? streaksDoc.data().dayStreak || 0 : 0;
          updatedUserData.lastActivity = streaksDoc.exists() ? streaksDoc.data().lastActivityDate : null;
        } catch {
          updatedUserData.points = 0;
          updatedUserData.streak = 0;
          updatedUserData.lastActivity = null;
        }

        try {
          const wordsSnapshot = await getDocs(collection(db, 'users', userId, 'card_added'));
          updatedUserData.wordCount = wordsSnapshot.size;
        } catch {
          updatedUserData.wordCount = 0;
        }

        setUsers((prev) => prev.map((u) => (u.id === userId ? updatedUserData : u)));

        if (selectedUser && selectedUser.id === userId) {
          const [cardsSnapshot, quizzesSnapshot] = await Promise.all([
            getDocs(collection(db, 'users', userId, 'card_added')),
            getDocs(collection(db, 'users', userId, 'quiz_completions')),
          ]);

          const userDetails = {
            ...updatedUserData,
            totalWords: cardsSnapshot.size,
            totalQuizzes: quizzesSnapshot.size,
          };
          setSelectedUser(userDetails);
        }

        const today = new Date().toDateString();
        let activeCount = 0;
        let bannedCount = 0;
        let newTodayCount = 0;

        const updatedUsers = users.map((u) => (u.id === userId ? updatedUserData : u));
        updatedUsers.forEach((u) => {
          if (u.status === 'active' || !u.status) activeCount++;
          if (u.status === 'Lock') bannedCount++;
          if (u.createdAt && u.createdAt.toDate?.()?.toDateString() === today) newTodayCount++;
        });

        setAdminStats((prev) => ({
          ...prev,
          activeUsers: activeCount,
          bannedUsers: bannedCount,
          newUsersToday: newTodayCount,
        }));
      }
    } catch (error) {
      console.error('Error refreshing user data:', error);
    }
  };

  const executeAction = async () => {
    if (!selectedUser || !currentUser) return;

    try {
      const userRef = doc(db, 'users', selectedUser.id);
      let updateData = {};
      let logMessage = '';

      if (actionType === 'lock') {
        updateData = {
          status: 'Lock',
          lockedAt: new Date(),
          lockedBy: currentUser.uid,
          lockReason: actionReason,
        };
        logMessage = `Locked user ${selectedUser.email}`;
      } else if (actionType === 'unlock') {
        updateData = {
          status: 'active',
          unlockedAt: new Date(),
          unlockedBy: currentUser.uid,
          lockReason: '',
        };
        logMessage = `Unlocked user ${selectedUser.email}`;
      } else {
        return;
      }

      await updateDoc(userRef, updateData);
      await logAdminAction(logMessage, actionReason);
      await refreshUserData(selectedUser.id);

      Alert.alert('Success', 'Action completed successfully.');
      setShowActionModal(false);
      setShowUserModal(true);
    } catch (error) {
      console.error('Error executing action:', error);
      Alert.alert('Error', 'Failed to execute action.');
    }
  };

  const openNotificationModal = () => {
    setNotificationTitle('');
    setNotificationMessage('');
    setNotificationType('general');
    setShowNotificationModal(true);
  };

  const createNotification = async () => {
    if (!notificationTitle.trim() || !notificationMessage.trim()) {
      Alert.alert('Error', 'Please fill in both title and message.');
      return;
    }

    if (!currentUser) {
      Alert.alert('Error', 'You must be logged in to create notifications.');
      return;
    }

    try {
      setSendingNotification(true);

      const adminDoc = await getDoc(doc(db, 'users', currentUser.uid));
      if (!adminDoc.exists() || adminDoc.data().role !== 'admin') {
        Alert.alert('Error', 'Only admins can create notifications.');
        return;
      }

      const targetUserIds = users.filter((u) => u.role !== 'admin').map((u) => u.id);

      if (targetUserIds.length === 0) {
        Alert.alert('Error', 'No users found to send notification to.');
        return;
      }

      const notificationData = {
        title: notificationTitle.trim(),
        message: notificationMessage.trim(),
        type: notificationType,
        status: 'active',
        createdBy: currentUser.uid,
        createdByEmail: currentUser.email,
        targetType: 'all',
        targetUserIds: targetUserIds,
        readBy: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await addDoc(collection(db, 'notifications'), notificationData);

      try {
        await logAdminAction(
          `Created notification: "${notificationTitle}"`,
          `Sent to ${targetUserIds.length} users`
        );
      } catch {}

      Alert.alert('Success', 'Notification sent successfully!');
      setShowNotificationModal(false);

      setNotificationTitle('');
      setNotificationMessage('');
      setNotificationType('general');
    } catch (error) {
      console.error('Error creating notification:', error);
      let errorMessage = 'Failed to create notification. Please try again.';
      if (error.code === 'permission-denied') {
        errorMessage =
          'Permission denied. Make sure you have admin privileges and Firestore rules allow notification creation.';
      } else if (error.code === 'failed-precondition') {
        errorMessage = 'Database operation failed. Please check your internet connection.';
      } else if (error.code === 'unavailable') {
        errorMessage = 'Database is temporarily unavailable. Please try again later.';
      }
      Alert.alert('Error', errorMessage);
    } finally {
      setSendingNotification(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert('Confirm Logout', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut(auth);
            navigation.reset({
              index: 0,
              routes: [{ name: 'Welcome' }],
            });
          } catch (error) {
            Alert.alert('Error', 'Failed to sign out. Please try again.');
          }
        },
      },
    ]);
  };

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Verifying admin access...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#f0f9ff" />

      
      <View style={styles.header}>
        <TouchableOpacity style={styles.notificationCreateButton} onPress={openNotificationModal}>
          <Ionicons name="notifications" size={20} color="#ffffff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Admin Panel</Text>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={24} color="#ef4444" />
        </TouchableOpacity>
      </View>

      
      <View style={styles.statsSection}>
        <View style={styles.statsRow}>
          <StatCard icon="people-outline" value={adminStats.totalUsers} label="Total Users" color="#3b82f6" />
          <StatCard icon="checkmark-circle-outline" value={adminStats.activeUsers} label="Active" color="#10b981" />
          <StatCard icon="lock-closed-outline" value={adminStats.bannedUsers} label="Locked" color="#ef4444" />
          <StatCard icon="today-outline" value={adminStats.newUsersToday} label="New Today" color="#f59e0b" />
        </View>
      </View>

      
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color="#6b7280" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search users..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <TouchableOpacity style={styles.sortButton} onPress={() => setShowSortModal(true)}>
          <Ionicons name="funnel" size={20} color="#3b82f6" />
        </TouchableOpacity>
      </View>

      
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Loading users...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredUsers}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <UserCard user={item} />}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No users found</Text>
            </View>
          }
        />
      )}

      
      <Modal visible={showUserModal} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowUserModal(false)}>
              <Ionicons name="close" size={24} color="#111827" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>User Details</Text>
            <View style={{ width: 24 }} />
          </View>

          {selectedUser ? (
            <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
              
              <View style={styles.userDetailCard}>
                <Text style={styles.detailTitle}>Basic Information</Text>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Name:</Text>
                  <Text style={styles.detailValue}>{selectedUser.fullName || 'No Name'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Email:</Text>
                  <Text style={styles.detailValue}>{selectedUser.email}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Status:</Text>
                  <Text
                    style={[
                      styles.detailValue,
                      { color: selectedUser.status === 'Lock' ? '#ef4444' : '#10b981' },
                    ]}
                  >
                    {selectedUser.status === 'Lock' ? 'Lock' : 'Active'}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Created:</Text>
                  <Text style={styles.detailValue}>{formatDate(selectedUser.createdAt)}</Text>
                </View>
              </View>

              
              {selectedUser.role !== 'admin' && (
                <View style={styles.userDetailCard}>
                  <Text style={styles.detailTitle}>Statistics</Text>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Day Streak:</Text>
                    <Text style={styles.detailValue}>{selectedUser.streak ?? 0}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Total Points:</Text>
                    <Text style={styles.detailValue}>{selectedUser.points ?? 0}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Words Added:</Text>
                    <Text style={styles.detailValue}>
                      {selectedUser.totalWords ?? selectedUser.wordCount ?? 0}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Quizzes Completed:</Text>
                    <Text style={styles.detailValue}>{selectedUser.totalQuizzes ?? 0}</Text>
                  </View>
                  {selectedUser.status === 'Lock' && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Reason:</Text>
                      <Text style={styles.detailValue}>{selectedUser.lockReason || '—'}</Text>
                    </View>
                  )}
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Last Activity:</Text>
                    <Text style={styles.detailValue}>{selectedUser.lastActivity || 'Never'}</Text>
                  </View>
                </View>
              )}

              
              {selectedUser.role !== 'admin' && (
                <View style={styles.actionButtons}>
                  {selectedUser.status !== 'Lock' ? (
                    <TouchableOpacity style={styles.actionButton} onPress={() => openActionModal('lock')}>
                      <Text style={styles.actionButtonText}>Lock User</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity style={styles.actionButton} onPress={() => openActionModal('unlock')}>
                      <Text style={styles.actionButtonText}>Unlock User</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </ScrollView>
          ) : (
            <View style={[styles.centerContainer, { paddingTop: 40 }]}>
              <ActivityIndicator size="small" color="#3b82f6" />
              <Text style={styles.loadingText}>Loading user...</Text>
            </View>
          )}
        </SafeAreaView>
      </Modal>

      
      <Modal visible={showActionModal} animationType="slide" presentationStyle="formSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowActionModal(false)}>
              <Ionicons name="close" size={24} color="#111827" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {actionType === 'lock' && 'Lock User'}
              {actionType === 'unlock' && 'Unlock User'}
            </Text>
            <View style={{ width: 24 }} />
          </View>

          <View style={styles.modalContent}>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Reason (required):</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={actionReason}
                onChangeText={setActionReason}
                placeholder="Enter reason for this action..."
                multiline
                numberOfLines={3}
              />
            </View>

            <TouchableOpacity
              style={[styles.confirmButton, { opacity: actionReason.trim() ? 1 : 0.5 }]}
              onPress={executeAction}
              disabled={!actionReason.trim()}
            >
              <Text style={styles.confirmButtonText}>Confirm</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>

      
      <Modal visible={showNotificationModal} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowNotificationModal(false)}>
              <Ionicons name="close" size={24} color="#111827" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Create Notification</Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            
            <View style={styles.notificationHeaderCard}>
              <View style={styles.notificationIconContainer}>
                <Ionicons name="notifications" size={24} color="#3b82f6" />
              </View>
              <Text style={styles.notificationHeaderTitle}>Send Notification to All Users</Text>
            </View>

            
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Notification Title</Text>
              <TextInput
                style={[styles.input, styles.notificationTitleInput]}
                value={notificationTitle}
                onChangeText={setNotificationTitle}
                placeholder="Enter a catchy title..."
                maxLength={100}
                placeholderTextColor="#9ca3af"
              />
              <Text style={styles.characterCount}>{notificationTitle.length}/100</Text>
            </View>

            
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Message</Text>
              <TextInput
                style={[styles.input, styles.notificationMessageInput]}
                value={notificationMessage}
                onChangeText={setNotificationMessage}
                placeholder="Write your message here..."
                multiline
                numberOfLines={6}
                maxLength={500}
                placeholderTextColor="#9ca3af"
                textAlignVertical="top"
              />
              <Text style={styles.characterCount}>{notificationMessage.length}/500</Text>
            </View>

            
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Notification Category</Text>
              <View style={styles.typeSelector}>
                {[
                  { key: 'general', label: 'General', icon: 'information-circle', color: '#4f46e5', desc: 'Regular updates and information' },
                  { key: 'announcement', label: 'Announcement', icon: 'megaphone', color: '#059669', desc: 'Important news and updates' },
                  { key: 'warning', label: 'Warning', icon: 'warning', color: '#ea580c', desc: 'Urgent attention required' },
                ].map((type) => (
                  <TouchableOpacity
                    key={type.key}
                    style={[
                      styles.typeCard,
                      notificationType === type.key && [styles.typeCardSelected, { borderColor: type.color }],
                    ]}
                    onPress={() => setNotificationType(type.key)}
                  >
                    <View style={[styles.typeIconContainer, { backgroundColor: type.color + '20' }]}>
                      <Ionicons
                        name={type.icon}
                        size={24}
                        color={notificationType === type.key ? type.color : '#64748b'}
                      />
                    </View>
                    <View style={styles.typeTextContainer}>
                      <Text
                        style={[
                          styles.typeTitle,
                          notificationType === type.key && { color: type.color },
                        ]}
                      >
                        {type.label}
                      </Text>
                      <Text style={styles.typeDescription}>{type.desc}</Text>
                    </View>
                    {notificationType === type.key && (
                      <View style={[styles.typeCheckmark, { backgroundColor: type.color }]}>
                        <Ionicons name="checkmark" size={16} color="#ffffff" />
                      </View>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            
            <TouchableOpacity
              style={[
                styles.sendNotificationButton,
                {
                  opacity: !notificationTitle.trim() || !notificationMessage.trim() || sendingNotification ? 0.5 : 1,
                  backgroundColor: sendingNotification ? '#9ca3af' : '#10b981',
                },
              ]}
              onPress={createNotification}
              disabled={!notificationTitle.trim() || !notificationMessage.trim() || sendingNotification}
            >
              <View style={styles.sendButtonContent}>
                {sendingNotification ? (
                  <>
                    <ActivityIndicator size="small" color="#ffffff" style={{ marginRight: 8 }} />
                    <Text style={styles.sendNotificationButtonText}>Sending...</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="send" size={20} color="#ffffff" style={{ marginRight: 8 }} />
                    <Text style={styles.sendNotificationButtonText}>Send</Text>
                  </>
                )}
              </View>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      
      <Modal visible={showSortModal} animationType="fade" transparent>
        <View style={styles.sortModalOverlay}>
          <View style={styles.sortModalContainer}>
            <View style={styles.sortModalHeader}>
              <Text style={styles.sortModalTitle}>Filter Users</Text>
              <TouchableOpacity onPress={() => setShowSortModal(false)}>
                <Ionicons name="close" size={24} color="#111827" />
              </TouchableOpacity>
            </View>

            <View style={styles.sortOptions}>
              {[
                { key: 'total', label: 'All Users', icon: 'people-outline' },
                { key: 'active', label: 'Active Users', icon: 'checkmark-circle-outline' },
                { key: 'locked', label: 'Locked Users', icon: 'lock-closed-outline' },
                { key: 'newToday', label: 'New Today', icon: 'today-outline' },
                { key: 'user', label: 'Regular Users', icon: 'person-outline' },
                { key: 'admin', label: 'Admins', icon: 'shield-checkmark-outline' },
              ].map((option) => (
                <TouchableOpacity
                  key={option.key}
                  style={[styles.sortOption, sortFilter === option.key && styles.sortOptionSelected]}
                  onPress={() => {
                    setSortFilter(option.key);
                    setShowSortModal(false);
                  }}
                >
                  <Ionicons
                    name={option.icon}
                    size={20}
                    color={sortFilter === option.key ? '#3b82f6' : '#64748b'}
                  />
                  <Text
                    style={[styles.sortOptionText, sortFilter === option.key && styles.sortOptionTextSelected]}
                  >
                    {option.label}
                  </Text>
                  {sortFilter === option.key && <Ionicons name="checkmark" size={20} color="#3b82f6" />}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f9ff' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 16, fontSize: 16, color: '#6b7280' },

  header: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0f2fe',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0f172a',
    flex: 1,
    textAlign: 'center',
  },
  logoutButton: { padding: 8, borderRadius: 8, backgroundColor: '#fef2f2' },
  notificationCreateButton: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#3b82f6',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },

  statsSection: {
    backgroundColor: '#ffffff',
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0f2fe',
  },
  statsRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 12 },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#0ea5e9',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    borderTopWidth: 3,
  },
  statIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statValue: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 2 },
  statLabel: { fontSize: 11, color: '#64748b', fontWeight: '600', textAlign: 'center' },

  searchContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    gap: 12,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchInput: { flex: 1, fontSize: 16, color: '#0f172a' },
  sortButton: {
    width: 48,
    height: 48,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },

  listContainer: { padding: 20 },
  userCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#0ea5e9',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  userHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  userInfo: { flex: 1 },
  userNameRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  userName: { fontSize: 16, fontWeight: '600', color: '#0f172a', marginRight: 8 },
  adminBadge: { backgroundColor: '#06b6d4', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, alignSelf: 'flex-start' },
  adminBadgeText: { fontSize: 10, fontWeight: '600', color: '#ffffff' },
  userEmail: { fontSize: 14, color: '#64748b' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, minWidth: 60, alignItems: 'center' },
  statusText: { fontSize: 12, fontWeight: '600', color: '#ffffff', textTransform: 'capitalize' },

  userQuickStats: { flexDirection: 'row', justifyContent: 'space-between' },
  userQuickStat: { fontSize: 13, color: '#64748b' },
  statNumber: { fontWeight: '600', color: '#0f172a' },

  emptyContainer: { padding: 40, alignItems: 'center' },
  emptyText: { fontSize: 16, color: '#64748b', textAlign: 'center' },

  modalContainer: { flex: 1, backgroundColor: '#f0f9ff' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0f2fe',
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  modalContent: { flex: 1, padding: 20 },

  userDetailCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#0ea5e9',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  detailTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 16,
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: '#e0f2fe',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  detailLabel: { fontSize: 14, fontWeight: '600', color: '#64748b', flex: 1 },
  detailValue: { fontSize: 14, fontWeight: '500', color: '#0f172a', flex: 2, textAlign: 'right' },

  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  actionButton: {
    backgroundColor: '#f63b3bff',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    width: '80%',
  },
  actionButtonText: { fontSize: 14, fontWeight: '600', color: '#ffffff' },

  sortModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  sortModalContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    margin: 20,
    minWidth: 280,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  sortModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  sortModalTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  sortOptions: { padding: 8 },
  sortOption: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, marginVertical: 2, gap: 12 },
  sortOptionSelected: { backgroundColor: '#eff6ff' },
  sortOptionText: { flex: 1, fontSize: 16, color: '#64748b' },
  sortOptionTextSelected: { color: '#3b82f6', fontWeight: '600' },

  inputContainer: { marginBottom: 24 },
  inputLabel: { fontSize: 16, fontWeight: '600', color: '#0f172a', marginBottom: 8 },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#0f172a',
  },
  textArea: { height: 80, textAlignVertical: 'top' },
  confirmButton: { backgroundColor: '#3b82f6', paddingVertical: 16, borderRadius: 12, alignItems: 'center', marginTop: 20 },
  confirmButtonText: { fontSize: 16, fontWeight: '600', color: '#ffffff' },
  userBadge: { backgroundColor: '#09a01dff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, alignSelf: 'flex-start' },
  userBadgeText: { fontSize: 10, fontWeight: '600', color: '#ffffff' },

  
  notificationHeaderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    alignItems: 'center',
    shadowColor: '#3b82f6',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#e0f2fe',
  },
  notificationIconContainer: {
    width: 48,
    height: 48,
    backgroundColor: '#eff6ff',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  notificationHeaderTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'center',
  },

  notificationTitleInput: {
    fontSize: 18,
    fontWeight: '600',
    borderColor: '#3b82f6',
    borderWidth: 2,
  },
  notificationMessageInput: {
    minHeight: 120,
    fontSize: 16,
    lineHeight: 24,
    borderColor: '#3b82f6',
    borderWidth: 2,
  },
  characterCount: {
    fontSize: 12,
    color: '#9ca3af',
    textAlign: 'right',
    marginTop: 4,
  },

  typeSelector: {
    gap: 12,
  },
  typeCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: '#e5e7eb',
    flexDirection: 'row',
    alignItems: 'center',
  },
  typeCardSelected: {
    borderWidth: 2,
    backgroundColor: '#f8fafc',
    shadowColor: '#3b82f6',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  typeIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  typeTextContainer: {
    flex: 1,
  },
  typeTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 2,
  },
  typeDescription: {
    fontSize: 13,
    color: '#64748b',
  },
  typeCheckmark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sendNotificationButton: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  sendButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sendNotificationButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
});

export default AdminScreen;
