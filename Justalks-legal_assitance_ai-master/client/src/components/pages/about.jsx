import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Scale, Search, Upload, Users, MapPin, FileText, Sparkles, Shield } from 'lucide-react';
import styles from '../styles/about.module.css';
import { useNavigate } from "react-router-dom";



function About() {
  const navigate = useNavigate();
  const [activeFeature, setActiveFeature] = useState(null);

  const features = [
    {
      id: 1,
      icon: <Scale className={styles.featureIcon} />,
      title: "IPC Code Integration",
      description: "Powered by RAG technology with comprehensive IPC code PDF database for accurate legal references and instant answers.",
      color: "#4F46E5"
    },
    {
      id: 2,
      icon: <Search className={styles.featureIcon} />,
      title: "Real-time Web Search",
      description: "Stay updated with the latest legal amendments, case laws, and judiciary news through integrated web search capabilities.",
      color: "#7C3AED"
    },
    {
      id: 3,
      icon: <Upload className={styles.featureIcon} />,
      title: "Document Upload & Analysis",
      description: "Upload legal documents, case files, or any PDF for intelligent RAG-based analysis and insights.",
      color: "#2563EB"
    },
    {
      id: 4,
      icon: <Users className={styles.featureIcon} />,
      title: "Community Hub",
      description: "Connect with legal professionals and citizens. Share thoughts, discuss cases, and learn from collective wisdom.",
      color: "#059669"
    },
    {
      id: 5,
      icon: <MapPin className={styles.featureIcon} />,
      title: "Law Map Navigator",
      description: "Locate nearby police stations, lawyers, and law firms with our interactive map feature for immediate assistance.",
      color: "#DC2626"
    }
  ];

  return (
    <div className={styles.container}>
      {/* Home Button */}
      <Link to="/" className={styles.homeBtn}>
        🏠 Home
      </Link>

      {/* Hero Section */}
      <section className={styles.hero}>
        <div className={styles.heroContent}>
          <div className={styles.badge}>
            <Shield size={16} />
            <span>Justice Made Accessible</span>
          </div>
          <h1 className={styles.title}>
            Welcome to <span className={styles.brand}>JustTalks</span>
          </h1>
          <p className={styles.subtitle}>
            Your intelligent legal companion powered by AI. Bridging the gap between citizens and justice with cutting-edge technology.
          </p>
          <div className={styles.stats}>
            <div className={styles.stat}>
              <Sparkles className={styles.statIcon} />
              <div>
                <div className={styles.statNumber}>AI-Powered</div>
                <div className={styles.statLabel}>RAG Technology</div>
              </div>
            </div>
            <div className={styles.stat}>
              <FileText className={styles.statIcon} />
              <div>
                <div className={styles.statNumber}>IPC Codes</div>
                <div className={styles.statLabel}>Complete Database</div>
              </div>
            </div>
            <div className={styles.stat}>
              <Users className={styles.statIcon} />
              <div>
                <div className={styles.statNumber}>Community</div>
                <div className={styles.statLabel}>Driven Platform</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mission Section */}
      <section className={styles.mission}>
        <h2 className={styles.sectionTitle}>Our Mission</h2>
        <p className={styles.missionText}>
          At JustTalks, we believe that access to legal information shouldn't be a privilege—it's a right. 
          We've built an intelligent chatbot that democratizes legal knowledge, making it easy for everyone 
          to understand their rights, navigate legal complexities, and connect with the right resources.
        </p>
      </section>

      {/* Features Section */}
      <section className={styles.features}>
        <h2 className={styles.sectionTitle}>Powerful Features</h2>
        <div className={styles.featureGrid}>
          {features.map((feature) => (
            <div
              key={feature.id}
              className={`${styles.featureCard} ${activeFeature === feature.id ? styles.active : ''}`}
              onMouseEnter={() => setActiveFeature(feature.id)}
              onMouseLeave={() => setActiveFeature(null)}
              style={{
                '--feature-color': feature.color
              }}
            >
              <div className={styles.featureIconWrapper}>
                {feature.icon}
              </div>
              <h3 className={styles.featureTitle}>{feature.title}</h3>
              <p className={styles.featureDescription}>{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className={styles.howItWorks}>
        <h2 className={styles.sectionTitle}>How It Works</h2>
        <div className={styles.steps}>
          <div className={styles.step}>
            <div className={styles.stepNumber}>1</div>
            <h3 className={styles.stepTitle}>Ask Your Question</h3>
            <p className={styles.stepText}>Type your legal query in plain language—no legal jargon needed.</p>
          </div>
          <div className={styles.stepConnector}></div>
          <div className={styles.step}>
            <div className={styles.stepNumber}>2</div>
            <h3 className={styles.stepTitle}>AI Analysis</h3>
            <p className={styles.stepText}>Our RAG system searches IPC codes and web sources for relevant information.</p>
          </div>
          <div className={styles.stepConnector}></div>
          <div className={styles.step}>
            <div className={styles.stepNumber}>3</div>
            <h3 className={styles.stepTitle}>Get Clear Answers</h3>
            <p className={styles.stepText}>Receive accurate, easy-to-understand responses with references and next steps.</p>
          </div>
        </div>
      </section>

      {/* Technology Section */}
      <section className={styles.technology}>
        <h2 className={styles.sectionTitle}>Built on Advanced Technology</h2>
        <div className={styles.techGrid}>
          <div className={styles.techCard}>
            <h4>RAG Architecture</h4>
            <p>Retrieval-Augmented Generation ensures responses are grounded in verified legal documents and current information.</p>
          </div>
          <div className={styles.techCard}>
            <h4>Natural Language Processing</h4>
            <p>Understand and communicate complex legal concepts in simple, conversational language.</p>
          </div>
          <div className={styles.techCard}>
            <h4>Real-time Updates</h4>
            <p>Web search integration keeps you informed about the latest legal developments and amendments.</p>
          </div>
          <div className={styles.techCard}>
            <h4>Location Services</h4>
            <p>Interactive maps help you find legal resources in your area when you need them most.</p>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className={styles.cta}>
        <h2 className={styles.ctaTitle}>Ready to Get Started?</h2>
        <p className={styles.ctaText}>
          Join thousands who are already using JustTalks to navigate the legal system with confidence.
        </p>
        <button
        className={styles.ctaButton}
        onClick={() => navigate("/")}
        >
        Start Chatting Now
        </button>
      </section>
    </div>
  );
}

export default About;