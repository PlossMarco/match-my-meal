import { useState, useEffect } from 'react';
import Purchases, { CustomerInfo, PurchasesOffering } from 'react-native-purchases';

const API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_API_KEY ?? '';

export function initializePurchases() {
  if (!API_KEY || API_KEY === 'HIER_DEINEN_KEY_EINTRAGEN') return;
  Purchases.configure({ apiKey: API_KEY });
}

export function usePurchases() {
  const [isPro, setIsPro] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [offering, setOffering] = useState<PurchasesOffering | null>(null);

  useEffect(() => {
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
    const customerInfo = await Purchases.restorePurchases();
    const pro = !!customerInfo.entitlements.active['pro'];
    setIsPro(pro);
    return pro;
  };

  return { isPro, isLoading, offering, purchasePackage, restorePurchases };
}
