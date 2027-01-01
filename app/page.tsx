import Aperture from '@/components/Aperture';
import Battery from '@/components/Battery';
import Build from '@/components/Build';
import Compare from '@/components/Compare';
import Design from '@/components/Design';
import Hero from '@/components/Hero';
import Highlights from '@/components/Highlights';
import Island from '@/components/Island';
import Nav from '@/components/Nav';
import Performance from '@/components/Performance';
import Siri from '@/components/Siri';
import Specs from '@/components/Specs';
import World from '@/components/World';
import Zoom from '@/components/Zoom';

export default function Home() {
  return (
    <>
      <a href="#tasarim" className="skip">İçeriğe geç</a>
      <World />
      <Nav />
      <main>
        <Hero />
        <Highlights />
        <Design />
        <Aperture />
        <Zoom />
        <Performance />
        <Battery />
        <Island />
        <Siri />
        <Compare />
        <Build />
        <Specs />
      </main>
    </>
  );
}
