import { Link, Route, Routes } from 'react-router'

function Home() {
  return (
    <main className="gosafiri-shell">
      <nav className="gosafiri-nav">
        <div className="gosafiri-brand"><span>GO</span>SAFIRI</div>
        <Link className="gosafiri-link" to="/login">Connexion</Link>
      </nav>

      <section className="gosafiri-hero">
        <div>
          <p className="eyebrow">TRANSPORT • HAÏTI</p>
          <h1>Votre course,<br /><span>en un clic.</span></h1>
          <p className="hero-copy">GoSafiri connecte passagers et chauffeurs pour des déplacements simples, rapides et sûrs.</p>
          <div className="hero-actions">
            <Link className="primary-button" to="/app">Commander une course</Link>
            <Link className="secondary-button" to="/driver">Devenir chauffeur</Link>
          </div>
        </div>
        <div className="ride-card">
          <div className="map-dot map-dot-a" />
          <div className="map-dot map-dot-b" />
          <div className="route-line" />
          <div className="ride-card-content">
            <small>COURSE RAPIDE</small>
            <strong>Votre chauffeur est en route</strong>
            <span>Suivi en temps réel • Paiement flexible</span>
          </div>
        </div>
      </section>

      <section className="feature-grid">
        <article><b>01</b><h2>Simple</h2><p>Choisissez votre destination et demandez une course en quelques secondes.</p></article>
        <article><b>02</b><h2>Sûr</h2><p>Une plateforme pensée pour connecter passagers et chauffeurs vérifiés.</p></article>
        <article><b>03</b><h2>Local</h2><p>Conçue pour les réalités du transport en Haïti et pour évoluer avec vos besoins.</p></article>
      </section>
    </main>
  )
}

function Login() {
  return <main className="center-page"><div className="simple-card"><div className="gosafiri-brand"><span>GO</span>SAFIRI</div><h1>Connexion</h1><p>La connexion sera disponible ici.</p><Link className="primary-button" to="/">Retour à l'accueil</Link></div></main>
}

function Placeholder({ title }: { title: string }) {
  return <main className="center-page"><div className="simple-card"><div className="gosafiri-brand"><span>GO</span>SAFIRI</div><h1>{title}</h1><p>Cette section est prête pour l'intégration des fonctionnalités GoSafiri.</p><Link className="primary-button" to="/">Retour à l'accueil</Link></div></main>
}

export default function App() {
  return <Routes><Route path="/" element={<Home />} /><Route path="/login" element={<Login />} /><Route path="/app" element={<Placeholder title="Application passager" />} /><Route path="/driver" element={<Placeholder title="Espace chauffeur" />} /><Route path="/admin" element={<Placeholder title="Administration" />} /><Route path="*" element={<Placeholder title="Page introuvable" />} /></Routes>
}
