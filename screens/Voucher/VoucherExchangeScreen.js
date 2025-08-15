import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Image,
  Alert,
  Modal,
  Animated,
  Dimensions,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getAuth } from 'firebase/auth';
import { db } from '../../firebaseConfig';
import { doc, onSnapshot } from 'firebase/firestore';

const { width, height } = Dimensions.get('window');

// Main component for the Voucher Exchange screen
const VoucherExchangeScreen = ({ navigation }) => {
  const [userPoints, setUserPoints] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showRedeemModal, setShowRedeemModal] = useState(false);
  const [selectedVoucher, setSelectedVoucher] = useState(null);

  const vouchers = [
    {
      id: 1,
      brand: 'Walmart',
      value: '$10',
      points: 500,
      image: require('../../assets/walmart-logo.png'),
      description: 'Shop for groceries & essentials',
      color: '#0071ce'
    },
    {
      id: 2,
      brand: 'Costco',
      value: '$15',
      points: 750,
      image: require('../../assets/Costco.png'),
      description: 'Wholesale shopping membership',
      color: '#e31837'
    },
    {
      id: 3,
      brand: 'FreshCo',
      value: '$10',
      points: 500,
      image: require('../../assets/Freshco.png'),
      description: 'Fresh groceries & produce',
      color: '#00a651'
    },
    {
      id: 4,
      brand: 'Tim Hortons',
      value: '$5',
      points: 250,
      image: require('../../assets/TH.png'),
      description: 'Coffee, donuts & breakfast',
      color: '#c8102e'
    }
  ];

  // Sync user points with Firestore in real-time
  useEffect(() => {
    const authInstance = getAuth();
    const currentUser = authInstance.currentUser;
    
    if (!currentUser) {
      setLoading(false);
      return;
    }

    const userId = currentUser.uid;
    const pointsRef = doc(db, 'users', userId, 'stats', 'points');
    
    const unsubscribePoints = onSnapshot(
      pointsRef, 
      (pointsDoc) => {
        if (pointsDoc.exists()) {
          setUserPoints(pointsDoc.data().totalPoints || 0);
        } else {
          setUserPoints(0);
        }
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching points:', error);
        setUserPoints(0);
        setLoading(false);
      }
    );

    return () => {
      unsubscribePoints();
    };
  }, []);


  // Show the redeem modal
  const showModal = () => {
    setShowRedeemModal(true);
  };

  // Hide the redeem modal and clear selected voucher
  const hideModal = () => {
    setShowRedeemModal(false);
    setSelectedVoucher(null);
  };

  // Handle voucher exchange: check points and show modal or alert
  const handleExchange = (voucher) => {
    if (userPoints >= voucher.points) {
      setSelectedVoucher(voucher);
      showModal();
    } else {
      const pointsNeeded = voucher.points - userPoints;
      Alert.alert(
        'Insufficient Points',
        `You need ${pointsNeeded} more points to exchange for this voucher.`,
        [{ text: 'OK' }]
      );
    }
  };

  // Modal component for displaying voucher redemption confirmation and QR code
  const RedeemModal = () => {
    // Pre-calculate styles to avoid computation during render

    const successIconBgColor = selectedVoucher?.color 
      ? `${selectedVoucher.color}15` 
      : '#10b98115';
    
    const iconColor = selectedVoucher?.color || '#10b981';

    if (!showRedeemModal) return null;

    return (
      <Modal
        visible={showRedeemModal}
        transparent={true}
        animationType="slide"
        onRequestClose={hideModal}
        statusBarTranslucent={false}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity 
            style={styles.modalBackdrop} 
            activeOpacity={1} 
            onPress={hideModal}
          />
          
          <View style={styles.modalContainer}>
            <View style={styles.successIconContainer}>
              <View style={[
                styles.successIcon, 
                { backgroundColor: successIconBgColor }
              ]}>
                <Ionicons name="checkmark-circle" size={48} color={iconColor} />
              </View>
            </View>

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Voucher Redeemed!</Text>
              <Text style={styles.modalSubtitle}>
                Thank you for redeeming your {selectedVoucher?.brand || 'voucher'}
              </Text>
            </View>

            <View style={styles.voucherInfoCard}>
              <View style={styles.voucherInfoHeader}>
                {selectedVoucher?.image && (
                  <Image
                    source={selectedVoucher.image}
                    style={styles.modalLogo}
                    resizeMode="contain"
                  />
                )}
                <View style={styles.voucherDetails}>
                  <Text style={styles.modalBrandName}>{selectedVoucher?.brand || ''}</Text>
                  <Text style={styles.modalVoucherValue}>{selectedVoucher?.value || ''} Gift Card</Text>
                </View>
              </View>
            </View>

            <View style={styles.qrSection}>
              <Text style={styles.qrTitle}>Your Digital Voucher</Text>
              <Text style={styles.qrSubtitle}>Scan to see something surprising.</Text>
              
              <View style={styles.qrContainer}>
                <Image
                  source={require('../../assets/QR_Thankyou.png')}
                  style={styles.qrCode}
                  resizeMode="contain"
                />
                <View style={styles.qrBorder} />
              </View>
              
              <Text style={styles.voucherCode}>Code: CODY-AND-DHRUVIL-ARE-ADORABLE</Text>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.closeButton, { borderColor: selectedVoucher?.color || '#e2e8f0' }]}
                onPress={hideModal}
              >
                <Text style={[styles.closeButtonText, { color: selectedVoucher?.color || '#64748b' }]}>Close</Text>
              </TouchableOpacity>
            </View>

            {/* Decorative Elements */}
            <View style={styles.decorativeElements}>
              <View style={[styles.decorativeCircle, styles.circle1]} />
              <View style={[styles.decorativeCircle, styles.circle2]} />
              <View style={[styles.decorativeCircle, styles.circle3]} />
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#f0f9ff" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => navigation.goBack()} 
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Reward Vouchers</Text>
        <View style={styles.headerRight} />
      </View>

      {/* Points Card */}
      <View style={styles.pointsCard}>
        <View style={styles.pointsHeader}>
          <View style={styles.pointsIconContainer}>
            <Ionicons name="diamond" size={32} color="#ec4899" />
          </View>
          <View style={styles.pointsInfo}>
            <Text style={styles.pointsLabel}>Available Points</Text>
            <Text style={styles.pointsValue}>
              {loading ? '...' : userPoints.toLocaleString()}
            </Text>
            <Text style={styles.pointsSubtext}>Ready to redeem</Text>
          </View>
        </View>
      </View>

      <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Available Rewards</Text>
            <Text style={styles.sectionSubtitle}>{vouchers.length} vouchers available</Text>
          </View>
          
          {vouchers.map((voucher) => {
            const canAfford = userPoints >= voucher.points;
            
            return (
              <View key={voucher.id} style={styles.voucherCard}>
                <View style={styles.voucherContent}>
                  <View style={styles.voucherLeft}>
                    <View style={[styles.logoContainer, { borderColor: voucher.color + '20' }]}>
                      <Image
                        source={voucher.image}
                        style={styles.logo}
                        resizeMode="contain"
                      />
                    </View>
                    
                    <View style={styles.voucherInfo}>
                      <Text style={styles.brandName}>{voucher.brand}</Text>
                      <Text style={styles.voucherDescription}>{voucher.description}</Text>
                      <Text style={styles.voucherValue}>{voucher.value} Gift Card</Text>
                      
                      <View style={styles.pointsContainer}>
                        <View style={styles.pointsRow}>
                          <Ionicons name="diamond" size={16} color="#ec4899" />
                          <Text style={styles.pointsText}>{voucher.points.toLocaleString()} points</Text>
                        </View>
                        {!canAfford && (
                          <View style={styles.insufficientBadge}>
                            <Text style={styles.insufficientText}>
                              Need {(voucher.points - userPoints).toLocaleString()} more
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                  
                  <TouchableOpacity
                    style={[
                      styles.exchangeBtn,
                      !canAfford && styles.disabledBtn,
                      canAfford && { backgroundColor: voucher.color }
                    ]}
                    onPress={() => handleExchange(voucher)}
                    activeOpacity={0.8}
                    disabled={loading}
                  >
                    <Text style={[
                      styles.exchangeBtnText,
                      !canAfford && styles.disabledBtnText
                    ]}>
                      Redeem
                    </Text>
                    <Ionicons 
                      name="arrow-forward" 
                      size={14} 
                      color={canAfford ? "#ffffff" : "#9ca3af"} 
                      style={styles.btnIcon}
                    />
                  </TouchableOpacity>
                </View>
                
                {canAfford && (
                  <View style={[styles.availableBorder, { backgroundColor: voucher.color }]} />
                )}
              </View>
            );
          })}
          
          <View style={styles.infoCard}>
            <View style={styles.infoHeader}>
              <Ionicons name="information-circle" size={24} color="#f59e0b" />
              <Text style={styles.infoTitle}>How to Earn Points</Text>
            </View>
            <View style={styles.infoList}>
              <View style={styles.infoItem}>
                <Ionicons name="checkmark-circle" size={18} color="#10b981" />
                <Text style={styles.infoText}>Complete vocabulary quizzes</Text>
              </View>
              <View style={styles.infoItem}>
                <Ionicons name="checkmark-circle" size={18} color="#10b981" />
                <Text style={styles.infoText}>Add new words to your collection</Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      <RedeemModal />
    </SafeAreaView>
  );
};

export default VoucherExchangeScreen;

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#f0f9ff' 
  },
  
  // Header Styles
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 18,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  backButton: { 
    width: 44, 
    height: 44, 
    alignItems: 'center', 
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: '#f8fafc'
  },
  headerTitle: { 
    flex: 1, 
    fontSize: 22, 
    fontWeight: '700', 
    color: '#1e293b', 
    textAlign: 'center' 
  },
  headerRight: { width: 44 },
  
  // Points Card Styles
  pointsCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 24,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
    overflow: 'hidden'
  },
  pointsHeader: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 24
  },
  pointsIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#fdf2f8',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 20,
    shadowColor: '#ec4899',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  pointsInfo: { 
    flex: 1 
  },
  pointsLabel: { 
    fontSize: 15, 
    color: '#64748b', 
    fontWeight: '600',
    marginBottom: 6,
    letterSpacing: 0.5
  },
  pointsValue: { 
    fontSize: 32, 
    fontWeight: '900', 
    color: '#1e293b',
    letterSpacing: -1,
    marginBottom: 2
  },
  pointsSubtext: {
    fontSize: 13,
    color: '#ec4899',
    fontWeight: '500'
  },
  
  // Content Styles
  scrollContainer: { flex: 1 },
  content: { 
    paddingHorizontal: 20, 
    paddingBottom: 40 
  },
  sectionHeader: {
    marginBottom: 20
  },
  sectionTitle: { 
    fontSize: 20, 
    fontWeight: '700', 
    color: '#1e293b', 
    marginBottom: 4
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500'
  },
  
  // Voucher Card Styles
  voucherCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    overflow: 'hidden',
    position: 'relative'
  },
  voucherContent: {
    padding: 20
  },
  voucherLeft: { 
    flexDirection: 'row', 
    alignItems: 'flex-start', 
    marginBottom: 16
  },
  logoContainer: {
    width: 64,
    height: 64,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  logo: {
    width: '80%',
    height: '80%',
    resizeMode: 'contain'
  },
  voucherInfo: { 
    flex: 1 
  },
  brandName: { 
    fontSize: 18, 
    fontWeight: '700', 
    color: '#1e293b', 
    marginBottom: 4
  },
  voucherDescription: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 6,
    lineHeight: 18
  },
  voucherValue: { 
    fontSize: 16, 
    color: '#ec4899', 
    fontWeight: '600',
    marginBottom: 12
  },
  pointsContainer: {
    flexDirection: 'column',
    gap: 8
  },
  pointsRow: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 6 
  },
  pointsText: { 
    fontSize: 14, 
    color: '#475569', 
    fontWeight: '600' 
  },
  insufficientBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#fde68a'
  },
  insufficientText: {
    color: '#92400e',
    fontSize: 12,
    fontWeight: '500'
  },
  
  // Button Styles
  exchangeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    minWidth: 100,
    gap: 6
  },
  disabledBtn: { 
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  exchangeBtnText: { 
    color: '#ffffff', 
    fontSize: 15, 
    fontWeight: '600' 
  },
  disabledBtnText: { 
    color: '#94a3b8' 
  },
  btnIcon: {
    marginLeft: 2
  },
  
  // Available border indicator
  availableBorder: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4
  },
  
  // Info Card Styles
  infoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#fdf2f8'
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 10
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b'
  },
  infoList: {
    gap: 12
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  infoText: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
    flex: 1
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 0,
    maxWidth: width * 0.9,
    width: '90%',
    maxHeight: height * 0.85,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.25,
    shadowRadius: 25,
    elevation: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  
  // Success Icon
  successIconContainer: {
    alignItems: 'center',
    marginTop: 30,
    marginBottom: 10,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  // Modal Header
  modalHeader: {
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 22,
  },
  
  // Voucher Info in Modal
  voucherInfoCard: {
    backgroundColor: '#f8fafc',
    marginHorizontal: 24,
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  voucherInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalLogo: {
    width: 48,
    height: 48,
    marginRight: 16,
  },
  voucherDetails: {
    flex: 1,
  },
  modalBrandName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  modalVoucherValue: {
    fontSize: 16,
    color: '#ec4899',
    fontWeight: '600',
  },
  
  // QR Section
  qrSection: {
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 32,
  },
  qrTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  qrSubtitle: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 24,
    textAlign: 'center',
  },
  qrContainer: {
    position: 'relative',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  qrCode: {
    width: 160,
    height: 160,
  },
  qrBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#e2e8f0',
    borderStyle: 'dashed',
  },
  voucherCode: {
    fontSize: 12,
    color: '#64748b',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    overflow: 'hidden',
  },
  
  // Modal Actions
  modalActions: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  closeButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  closeButtonText: {
    color: '#64748b',
    fontSize: 16,
    fontWeight: '600',
  },
  
  // Decorative Elements
  decorativeElements: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: -1,
  },
  decorativeCircle: {
    position: 'absolute',
    borderRadius: 50,
    opacity: 0.05,
  },
  circle1: {
    width: 100,
    height: 100,
    backgroundColor: '#ec4899',
    top: -50,
    right: -50,
  },
  circle2: {
    width: 60,
    height: 60,
    backgroundColor: '#10b981',
    bottom: 100,
    left: -30,
  },
  circle3: {
    width: 80,
    height: 80,
    backgroundColor: '#f59e0b',
    top: 200,
    right: -40,
  },
});