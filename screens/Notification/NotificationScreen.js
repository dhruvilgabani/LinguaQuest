import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getAuth } from 'firebase/auth';
import { db } from '../../firebaseConfig';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  where,
  getDoc,
  serverTimestamp,
} from 'firebase/firestore';

const NotificationScreen = ({ navigation }) => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [userRole, setUserRole] = useState(null);
  const [userStatus, setUserStatus] = useState(null);
  const [markingAllAsRead, setMarkingAllAsRead] = useState(false);

  const auth = getAuth();
  const userId = auth.currentUser?.uid;

  
  const getNotificationIcon = (type) => {
    switch (type) {
      case 'general':
        return 'information-circle-outline';
      case 'announcement':
        return 'megaphone-outline';
      case 'warning':
        return 'warning-outline';
      default:
        return 'information-circle-outline';
    }
  };

  const getNotificationColor = (type) => {
    switch (type) {
      case 'general':
        return '#3b82f6'; // Blue
      case 'announcement':
        return '#10b981'; // Green
      case 'warning':
        return '#f59e0b'; // Orange/Yellow
      default:
        return '#3b82f6'; // Default blue
    }
  };

  const formatWhen = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    if (isNaN(date?.getTime())) return '';
    const now = new Date();
    const diffMs = now - date;
    const diffH = diffMs / (1000 * 60 * 60);
    const diffD = diffH / 24;
    if (diffH < 1) {
      const m = Math.floor(diffMs / (1000 * 60));
      return `${m}m ago`;
    }
    if (diffH < 24) return `${Math.floor(diffH)}h ago`;
    if (diffD < 7) return `${Math.floor(diffD)}d ago`;
    return date.toLocaleDateString();
  };

  
  useEffect(() => {
    const loadUser = async () => {
      if (!userId) {
        setUserRole('user');
        setUserStatus(null);
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'users', userId));
        if (snap.exists()) {
          const data = snap.data();
          setUserRole(data.role || 'user');
          setUserStatus(data.status || 'active'); // default active
        } else {
          setUserRole('user');
          setUserStatus('active');
        }
      } catch (e) {
        console.error('Error fetching user role/status:', e);
        setUserRole('user');
        setUserStatus('active');
      }
    };
    loadUser();
  }, [userId]);

  
  const isNotificationForUser = (n) => {
    if (!userId) return false;
    const targetType = n.targetType || 'all';

    // Admins do not receive user notifications
    if (userRole === 'admin') return false;

    if (targetType === 'all') return true;
    if (targetType === 'active') return userStatus === 'active' || !userStatus;
    if (targetType === 'specific') {
      const ids = n.targetUserIds || [];
      return ids.includes(userId);
    }
    if (targetType === 'role_based') {
      const roles = n.targetRoles || [];
      return roles.includes(userRole || 'user');
    }
    // Unknown targetType: hide it
    return false;
  };

  
  useEffect(() => {
    if (!userId || userRole === null) return;

    // If admin, nothing to show
    if (userRole === 'admin') {
      setNotifications([]);
      setLoading(false);
      return;
    }

    let unsubscribe = () => {};
    let triedFallback = false;

    const subscribe = (withOrderBy = true) => {
      setLoading(true);
      const base = [collection(db, 'notifications'), where('status', '==', 'active')];
      const qRef = withOrderBy ? query(...base, orderBy('createdAt', 'desc')) : query(...base);

      unsubscribe = onSnapshot(
        qRef,
        (snapshot) => {
          const list = [];
          snapshot.forEach((d) => {
            const data = { id: d.id, ...d.data() };
            if (isNotificationForUser(data)) list.push(data);
          });
          if (!withOrderBy) {
            // sort client-side if we dropped orderBy
            list.sort((a, b) => {
              const ad = a.createdAt?.toMillis?.() ?? 0;
              const bd = b.createdAt?.toMillis?.() ?? 0;
              return bd - ad;
            });
          }
          setNotifications(list);
          setLoading(false);
        },
        (error) => {
          console.error('Notifications listener error:', error);
          if (!triedFallback && error?.code === 'failed-precondition') {
            triedFallback = true;
            unsubscribe();
            subscribe(false);
            return;
          }
          setLoading(false);
          Alert.alert('Error', 'Failed to load notifications.');
        }
      );
    };

    subscribe(true);
    return () => unsubscribe();
  }, [userId, userRole, userStatus]); // include status for 'active' targeting

  
  const markAsRead = async (notificationId, readBy = []) => {
    if (!userId || readBy?.includes?.(userId)) return;
    try {
      const ref = doc(db, 'notifications', notificationId);
      await updateDoc(ref, {
        readBy: arrayUnion(userId),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      console.error('Error marking notification as read:', error);
      Alert.alert('Error', 'Unable to mark notification as read. Please check your permissions.');
    }
  };

  const markAllAsRead = async () => {
    if (!userId || markingAllAsRead) return;

    const unread = notifications.filter((n) => !n.readBy?.includes?.(userId));
    if (unread.length === 0) {
      Alert.alert('Info', 'No unread notifications to mark as read');
      return;
    }

    setMarkingAllAsRead(true);
    try {
      await Promise.all(
        unread.map((n) =>
          updateDoc(doc(db, 'notifications', n.id), {
            readBy: arrayUnion(userId),
            updatedAt: serverTimestamp(),
          })
        )
      );
      Alert.alert('Success', 'All notifications marked as read');
    } catch (e) {
      console.error('Error marking all as read:', e);
      Alert.alert('Error', 'Failed to mark notifications as read. Please check your permissions.');
    } finally {
      setMarkingAllAsRead(false);
    }
  };

  
  const handleNotificationPress = async (notification) => {
    // Mark as read if not already read
    if (!notification.readBy?.includes?.(userId)) {
      await markAsRead(notification.id, notification.readBy);
    }
    
    // Navigate to NotificationDetail screen
    navigation.navigate('NotificationDetail', { notification });
  };

  
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.readBy?.includes?.(userId)).length,
    [notifications, userId]
  );
  const readCount = notifications.length - unreadCount;

  const filteredNotifications = useMemo(() => {
    if (filter === 'unread') return notifications.filter((n) => !n.readBy?.includes?.(userId));
    if (filter === 'read') return notifications.filter((n) => n.readBy?.includes?.(userId));
    return notifications;
  }, [notifications, filter, userId]);

  
  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 600);
  };

  
  const renderNotification = ({ item }) => {
    const isRead = item.readBy?.includes?.(userId);
    const color = getNotificationColor(item.type);
    const icon = getNotificationIcon(item.type);

    return (
      <TouchableOpacity
        style={[styles.notificationCard, isRead && styles.notificationCardRead]}
        onPress={() => handleNotificationPress(item)}
        activeOpacity={0.8}
      >
        <View style={styles.notificationHeader}>
          <View style={[styles.iconContainer, { backgroundColor: color + '15' }]}>
            <Ionicons name={icon} size={22} color={color} />
          </View>
          <View style={styles.notificationContent}>
            <View style={styles.titleRow}>
              <Text style={[styles.notificationTitle, isRead && styles.readTitle]} numberOfLines={1}>
                {item.title}
              </Text>
              {!isRead && <View style={styles.unreadIndicator} />}
            </View>
            <Text style={styles.notificationTime}>{formatWhen(item.createdAt)}</Text>
          </View>
          <View style={styles.chevronContainer}>
            <Ionicons name="chevron-forward" size={16} color="#d1d5db" />
          </View>
        </View>

        {!!item.message && (
          <Text style={[styles.notificationMessage, isRead && styles.readMessage]} numberOfLines={2}>
            {item.message}
          </Text>
        )}

        <View style={styles.notificationFooter}>
          <View style={[styles.typeBadge, { backgroundColor: color + '10', borderColor: color + '30' }]}>
            <Text style={[styles.typeBadgeText, { color }]}>{(item.type || 'INFO').toUpperCase()}</Text>
          </View>
          {isRead && (
            <View style={styles.readBadge}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={styles.readText}>Read</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const FilterButton = ({ filterKey, label, count }) => (
    <TouchableOpacity
      style={[styles.filterButton, filter === filterKey && styles.filterButtonActive]}
      onPress={() => setFilter(filterKey)}
    >
      <Text style={[styles.filterButtonText, filter === filterKey && styles.filterButtonTextActive]}>{label}</Text>
      {count > 0 && (
        <View style={[styles.filterBadge, filter === filterKey && styles.filterBadgeActive]}>
          <Text style={[styles.filterBadgeText, filter === filterKey && styles.filterBadgeTextActive]}>{count}</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  
  if (userRole === null) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (userRole === 'admin') {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color="#1f2937" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Notifications</Text>
          <View style={styles.headerRight} />
        </View>

        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconContainer}>
            <Ionicons name="shield-checkmark-outline" size={80} color="#d1d5db" />
          </View>
          <Text style={styles.emptyTitle}>Admin Account</Text>
          <Text style={styles.emptySubtitle}>
            Notifications are only available for regular users.{'\n'}Admin accounts don't receive user
            notifications.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#1f2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        <View style={styles.headerRight}>
          {unreadCount > 0 && (
            <TouchableOpacity
              style={[styles.markAllButton, markingAllAsRead && styles.markAllButtonDisabled]}
              onPress={markAllAsRead}
              disabled={markingAllAsRead}
            >
              {markingAllAsRead ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="checkmark-done" size={16} color="#ffffff" />
                  <Text style={styles.markAllButtonText}>Mark all read</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      
      <View style={styles.filterContainer}>
        <FilterButton filterKey="all" label="All" count={notifications.length} />
        <FilterButton filterKey="unread" label="Unread" count={unreadCount} />
        <FilterButton filterKey="read" label="Read" count={readCount} />
      </View>

      
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Loading notifications...</Text>
        </View>
      ) : filteredNotifications.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconContainer}>
            <Ionicons name="notifications-outline" size={80} color="#d1d5db" />
          </View>
          <Text style={styles.emptyTitle}>
            {filter === 'unread'
              ? 'No unread notifications'
              : filter === 'read'
              ? 'No read notifications'
              : 'No notifications yet'}
          </Text>
          <Text style={styles.emptySubtitle}>
            {filter === 'all'
              ? 'New notifications will appear here when they arrive'
              : `Switch to the ${filter === 'unread' ? 'read' : 'unread'} tab to see other notifications`}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredNotifications}
          keyExtractor={(item) => item.id}
          renderItem={renderNotification}
          contentContainerStyle={styles.listContainer}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#3b82f6']} tintColor="#3b82f6" />}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
};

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
    padding: 8,
    borderRadius: 12,
    backgroundColor: '#f0f9ff',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 16,
  },
  headerRight: {
    minWidth: 40,
    alignItems: 'flex-end',
  },
  markAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#3b82f6',
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  markAllButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  markAllButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
    marginLeft: 4,
  },

  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginRight: 12,
    borderRadius: 24,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  filterButtonActive: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  filterButtonTextActive: {
    color: '#ffffff',
  },
  filterBadge: {
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    backgroundColor: '#e5e7eb',
    minWidth: 24,
    alignItems: 'center',
  },
  filterBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  filterBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6b7280',
  },
  filterBadgeTextActive: {
    color: '#ffffff',
  },

  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6b7280',
    fontWeight: '500',
  },

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#f0f9ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 12,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#9ca3af',
    textAlign: 'center',
    lineHeight: 24,
    fontWeight: '500',
  },

  listContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  notificationCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    borderLeftWidth: 4,
    borderLeftColor: '#3b82f6',
  },
  notificationCardRead: {
    opacity: 0.85,
    borderLeftColor: '#d1d5db',
  },
  notificationHeader: {
    flexDirection: 'row',
    marginBottom: 16,
    alignItems: 'flex-start',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  notificationContent: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
    lineHeight: 22,
  },
  readTitle: {
    color: '#6b7280',
  },
  unreadIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ef4444',
    marginLeft: 8,
    marginTop: 6,
  },
  notificationTime: {
    fontSize: 13,
    color: '#9ca3af',
    fontWeight: '600',
  },
  chevronContainer: {
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationMessage: {
    fontSize: 14,
    lineHeight: 22,
    color: '#374151',
    marginBottom: 16,
    fontWeight: '500',
  },
  readMessage: {
    color: '#9ca3af',
  },
  notificationFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  readBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  readText: {
    fontSize: 12,
    color: '#10b981',
    fontWeight: '600',
    marginLeft: 4,
  },
});

export default NotificationScreen;