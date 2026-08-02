import { useState, useEffect } from 'react';
import Purchases, { CustomerInfo, PurchasesOffering } from 'react-native-purchases';

const API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_API_KEY ?? '';

// Nur in Testbuilds gesetzt (EAS-Environment "preview"). In "production"
// existiert die Variable nicht, dort greifen die Free-Limits wie gewohnt.
// Sideloaded APKs haben kein Play Billing – ohne das koennten Tester die
// Paywall nicht einmal freiwillig freikaufen.
const TEST_MODE = process.env.EXPO_PUBLIC_TEST_MODE === 'true';

export function initializePurchases() {
  // Im Testmodus gar nicht erst konfigurieren: der Rest des Hooks umgeht
  // RevenueCat ohnehin, und ein Test-Store-Key (test_…) laesst sich in einem
  // Release-APK nicht konfigurieren – die SDK verlangt dort einen Store-Key.
  if (TEST_MODE) return;
  if (!API_KEY || API_KEY === 'HIER_DEINEN_KEY_EINTRAGEN') return;
  Purchases.configure({ apiKey: API_KEY });
}

export function usePurchases() {
  const [isPro, setIsPro] = useState(TEST_MODE);
  const [isLoading, setIsLoading] = useState(!TEST_MODE);
  const [offering, setOffering] = useState<PurchasesOffering | null>(null);

  useEffect(() => {
    if (TEST_MODE) return;

    const load = async () => {
      try {
        const [customerInfo, offerings] = await Promise.all([
          Purchases.getCustomerInfo(),
          Purchases.getOfferings(),
        ]);
        setIsPro(!!customerInfo.entitlements.active['pro']);
        setOffering(offerings.current);
      } catch {
        // RevenueCat nicht konfiguriert oder kein Netz – kein Pro
      } finally {
        setIsLoading(false);
      }
    };

    load();

    Purchases.addCustomerInfoUpdateListener((info: CustomerInfo) => {
      setIsPro(!!info.entitlements.active['pro']);
    });
  }, []);

  const purchasePackage = async (type: 'monthly' | 'yearly'): Promise<boolean> => {
    if (TEST_MODE) return true;
    if (!offering) return false;
    const pkg = type === 'monthly' ? offering.monthly : offering.annual;
    if (!pkg) return false;
    try {
      const { customerInfo } = await Purchases.purchasePackage(pkg);
      const pro = !!customerInfo.entitlements.active['pro'];
      setIsPro(pro);
      return pro;
    } catch (e: any) {
      if (!e.userCancelled) throw e;
      return false;
    }
  };

  const restorePurchases = async (): Promise<boolean> => {
    if (TEST_MODE) return true;
    const customerInfo = await Purchases.restorePurchases();
    const pro = !!customerInfo.entitlements.active['pro'];
    setIsPro(pro);
    return pro;
  };

  return { isPro, isLoading, offering, purchasePackage, restorePurchases };
}
