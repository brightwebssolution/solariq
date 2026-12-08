import Link from "next/link";
import { EnergyIcon } from "../../components/layout/energy-icon";
import { EnergyIllustration } from "../../components/layout/energy-illustration";
import { site } from "../../config/site";
import { tools } from "../../content/public-pages";
import { publicMetadata } from "../../lib/seo/public-metadata";

export const metadata = publicMetadata(
  "/",
  "Free Solar Energy Calculators | SolarIQ by Bright Webs",
  "Free solar energy calculators to estimate battery backup, daily generation and system size.",
  { absoluteTitle: true },
);

const audiences = [
  ["Homeowners", "Budget backup power for lights, refrigeration and essential appliances."],
  ["Businesses", "Compare opening-hour and overnight loads before sizing equipment."],
  [
    "Power station buyers",
    "Check usable capacity, AC overhead and startup demand before purchase.",
  ],
  ["Installers", "Prepare a transparent estimate to discuss alongside the equipment review."],
];
const questions = [
  [
    "Do I need an account?",
    "The public calculators are free. You can calculate, save on this device, share a setup and download a report without an account.",
  ],
  [
    "What’s the difference between W and Wh?",
    "Watts measure how quickly equipment uses power. Watt-hours measure how much energy is consumed or stored over time.",
  ],
  [
    "Why is my battery’s actual runtime different?",
    "Battery age, reserve limits, appliance cycling, conversion losses and temperature can change actual runtime. Use measurements and manufacturer limits when available.",
  ],
  [
    "Can I use the results to approve an installation?",
    "Use the estimates for planning. A qualified installer should verify electrical design, wiring, ratings and protection.",
  ],
];

export default function HomePage() {
  return (
    <>
      <section className="home-hero">
        <div className="page-width hero-grid">
          <div>
            <p className="eyebrow">Free solar planning tools</p>
            <h1>{site.tagline}</h1>
            <p className="hero-copy">
              Estimate battery backup, model a day on solar and size a system around the appliances
              you actually use.
            </p>
            <div className="action-row">
              <Link className="button primary" href="/battery-runtime-calculator" prefetch={false}>
                Estimate runtime <EnergyIcon name="arrow" size={18} />
              </Link>
              <a className="button secondary" href="#calculators">
                Explore calculators
              </a>
            </div>
            <p className="hero-note">Free to use · No account required</p>
          </div>
          <EnergyIllustration />
        </div>
      </section>

      <section
        className="page-width content-section"
        id="calculators"
        aria-labelledby="calculator-title"
      >
        <div className="section-heading">
          <h2 id="calculator-title">Choose a calculator</h2>
          <p>Start with the question you need answered.</p>
        </div>
        <div className="tool-grid">
          {tools.slice(0, 4).map((tool) => (
            <Link key={tool.slug} href={"/" + tool.slug} prefetch={false} className="tool-link">
              <span className="tool-icon">
                <EnergyIcon name={tool.icon} size={24} />
              </span>
              <div>
                <h3>{tool.title}</h3>
                <p>{tool.teaser}</p>
              </div>
              <EnergyIcon name="arrow" size={18} />
            </Link>
          ))}
        </div>
        <Link className="text-link" href="/compare" prefetch={false}>
          Compare two setups using the same loads <EnergyIcon name="arrow" size={16} />
        </Link>
      </section>

      <section className="tinted-section">
        <div className="page-width content-section audience-layout">
          <div>
            <h2>Plan around real loads</h2>
            <p>
              Start with a measured reading or use editable planning assumptions. SolarIQ shows
              where conversion losses, reserve and changing demand affect the result.
            </p>
            <Link className="text-link" href="/how-it-works" prefetch={false}>
              See the methodology <EnergyIcon name="arrow" size={16} />
            </Link>
          </div>
          <dl>
            {audiences.map(([title, text]) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="page-width content-section faq-layout" aria-labelledby="home-faq">
        <div>
          <h2 id="home-faq">Common questions</h2>
          <p>Check your loads before you compare batteries.</p>
          <Link className="text-link" href="/appliance-wattage-guide" prefetch={false}>
            Browse appliance wattages <EnergyIcon name="arrow" size={16} />
          </Link>
        </div>
        <div className="faq-list">
          {questions.map(([title, answer]) => (
            <details key={title}>
              <summary>{title}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
