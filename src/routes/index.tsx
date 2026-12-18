import { useEffect } from 'react';
import Background from '@/components/Background';
import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import MeetSection from '@/components/MeetSection';
import InsideSection from '@/components/InsideSection';
import PourSection from '@/components/PourSection';
import MenuSection from '@/components/MenuSection';
import ShopSection from '@/components/ShopSection';
import FinaleSection from '@/components/FinaleSection';
import Footer from '@/components/Footer';
import CartBackdrop from '@/components/CartBackdrop';
import SizePopup from '@/components/SizePopup';
import AccountModal from '@/components/AccountModal';
import CartDrawer from '@/components/CartDrawer';
import CartBar from '@/components/CartBar';
import Cursor from '@/components/Cursor';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/')({
  ssr: false,
  head: () => ({ meta: [
    { title: 'Sip & Shine — Find your next sip' },
    { name: 'description', content: 'Explore six signature drinks in an immersive 3D experience. Pick your flavour, choose your size and try our concept-store checkout.' },
    { property: 'og:title', content: 'Sip & Shine — Find your next sip' },
    { property: 'og:description', content: 'Six colourful drinks. Real ingredients. A little everyday magic. Explore the Sip & Shine concept store.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Index,
});

function Index() {
  useEffect(() => {
    let mounted = true;
    import('@/lib/engine').then(({ initSite }) => { if (mounted) initSite(); });
    return () => { mounted = false; };
  }, []);

  return (
    <>
      <Background />
      <Navbar />
      <main>
        <Hero />
        <MeetSection />
        <InsideSection />
        <PourSection />
        <MenuSection />
        <ShopSection />
        <FinaleSection />
      </main>
      <Footer />
      <CartBackdrop />
      <SizePopup />
      <AccountModal />
      <CartDrawer />
      <CartBar />
      <Cursor />
    </>
  );
}

