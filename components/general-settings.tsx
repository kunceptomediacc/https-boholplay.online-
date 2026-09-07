'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const presets = [
  {
    id: 'court_green',
    name: 'Court Green',
    primary: '#17332d',
    accent: '#dff36a',
  },
  {
    id: 'ocean_blue',
    name: 'Bohol Ocean',
    primary: '#123b53',
    accent: '#5ed4d8',
  },
  {
    id: 'sunset',
    name: 'Island Sunset',
    primary: '#542f2a',
    accent: '#ffb45c',
  },
];

export function GeneralSettings() {
  const [settings, setSettings] = useState({
    logoData: '',
    primaryColor: '#17332d',
    accentColor: '#dff36a',
    colorStyle: 'court_green',
    autoRefreshSeconds: 30,
    facebookConnected: false,
    paymongoConnected: false,
    paymongoPublicKey: '',
    webhookUrl: '',
    licenseStatus: 'demo',
    licenseKey: '',
  });
  const [report, setReport] = useState({
    category: 'Bug report',
    subject: '',
    description: '',
  });
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    const response = await fetch('/api/owner/general-settings', {
      cache: 'no-store',
    });
    const data = await response.json();
    if (response.ok && data.settings)
      setSettings((current) => ({ ...current, ...data.settings }));
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  async function save() {
    const response = await fetch('/api/owner/general-settings', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(settings),
    });
    const data = await response.json();
    setNotice(response.ok ? 'General settings saved.' : data.error);
  }
  function uploadLogo(file?: File) {
    if (!file) return;
    if (file.size > 200000) {
      setNotice('Choose a PNG, JPG, or SVG logo under 200 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      setSettings({ ...settings, logoData: String(reader.result ?? '') });
    reader.readAsDataURL(file);
  }
  async function submitReport() {
    const response = await fetch('/api/owner/general-settings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(report),
    });
    const data = await response.json();
    setNotice(response.ok ? `Report ${data.id} submitted.` : data.error);
    if (response.ok) setReport({ ...report, subject: '', description: '' });
  }
  return (
    <main className="general-settings-shell">
      <header>
        <div>
          <a className="wordmark" href="/owner">
            Bohol<span>Play</span>
          </a>
          <p className="eyebrow">Owner administration</p>
          <h1>General settings</h1>
          <p>Demo controls prepared for licensed venue accounts.</p>
        </div>
        <a href="/owner">Return to dashboard</a>
      </header>
      {notice && (
        <div className="owner-notice" role="status">
          {notice}
        </div>
      )}
      <div className="general-settings-grid">
        <section className="general-settings-card brand-settings-card">
          <div>
            <p className="eyebrow">Branding</p>
            <h2>Logo and color management</h2>
          </div>
          <div className="logo-upload-row">
            <div
              className="logo-preview"
              style={{ background: settings.primaryColor }}
            >
              {settings.logoData ? (
                <img src={settings.logoData} alt="Venue logo preview" />
              ) : (
                <b>LOGO</b>
              )}
            </div>
            <label className="upload-logo-button">
              Upload logo
              <input
                type="file"
                accept="image/png,image/jpeg,image/svg+xml"
                onChange={(event) => uploadLogo(event.target.files?.[0])}
              />
            </label>
            {settings.logoData && (
              <button
                onClick={() => setSettings({ ...settings, logoData: '' })}
              >
                Remove
              </button>
            )}
          </div>
          <div className="brand-presets">
            {presets.map((preset) => (
              <button
                key={preset.id}
                className={settings.colorStyle === preset.id ? 'selected' : ''}
                onClick={() =>
                  setSettings({
                    ...settings,
                    colorStyle: preset.id,
                    primaryColor: preset.primary,
                    accentColor: preset.accent,
                  })
                }
              >
                <i style={{ background: preset.primary }} />
                <i style={{ background: preset.accent }} />
                {preset.name}
              </button>
            ))}
          </div>
          <div className="color-controls">
            <label>
              Primary color
              <input
                type="color"
                value={settings.primaryColor}
                onChange={(event) =>
                  setSettings({
                    ...settings,
                    primaryColor: event.target.value,
                    colorStyle: 'custom',
                  })
                }
              />
            </label>
            <label>
              Accent color
              <input
                type="color"
                value={settings.accentColor}
                onChange={(event) =>
                  setSettings({
                    ...settings,
                    accentColor: event.target.value,
                    colorStyle: 'custom',
                  })
                }
              />
            </label>
          </div>
          <Button onClick={save}>Save branding</Button>
        </section>
        <section className="general-settings-card">
          <p className="eyebrow">System</p>
          <h2>Refresh and integrations</h2>
          <label>
            Auto refresh
            <select
              value={settings.autoRefreshSeconds}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  autoRefreshSeconds: Number(event.target.value),
                })
              }
            >
              <option value={0}>Off</option>
              <option value={15}>Every 15 seconds</option>
              <option value={30}>Every 30 seconds</option>
              <option value={60}>Every minute</option>
              <option value={120}>Every 2 minutes</option>
            </select>
          </label>
          <div className="integration-row">
            <div>
              <strong>Facebook</strong>
              <span>Publish promotions and venue updates.</span>
            </div>
            <button
              className={settings.facebookConnected ? 'connected' : ''}
              onClick={() =>
                setSettings({
                  ...settings,
                  facebookConnected: !settings.facebookConnected,
                })
              }
            >
              {settings.facebookConnected ? 'Connected' : 'Connect test'}
            </button>
          </div>
          <div className="integration-row">
            <div>
              <strong>PayMongo</strong>
              <span>Online payments and payment confirmation.</span>
            </div>
            <button
              className={settings.paymongoConnected ? 'connected' : ''}
              onClick={() =>
                setSettings({
                  ...settings,
                  paymongoConnected: !settings.paymongoConnected,
                })
              }
            >
              {settings.paymongoConnected ? 'Connected' : 'Connect test'}
            </button>
          </div>
          <label>
            PayMongo public test key
            <Input
              value={settings.paymongoPublicKey ?? ''}
              placeholder="pk_test_••••••••"
              onChange={(event) =>
                setSettings({
                  ...settings,
                  paymongoPublicKey: event.target.value,
                })
              }
            />
          </label>
          <label>
            Webhook URL
            <Input
              value={settings.webhookUrl ?? ''}
              placeholder="https://your-domain.com/api/payments/webhook"
              onChange={(event) =>
                setSettings({ ...settings, webhookUrl: event.target.value })
              }
            />
          </label>
          <p className="settings-security-note">
            Secret API keys stay in protected server configuration and are never
            displayed here.
          </p>
          <Button onClick={save}>Save system settings</Button>
        </section>
        <section className="general-settings-card">
          <p className="eyebrow">Support</p>
          <h2>Submit a report</h2>
          <label>
            Category
            <select
              value={report.category}
              onChange={(event) =>
                setReport({ ...report, category: event.target.value })
              }
            >
              <option>Bug report</option>
              <option>Payment issue</option>
              <option>Booking issue</option>
              <option>Feature request</option>
            </select>
          </label>
          <label>
            Subject
            <Input
              value={report.subject}
              onChange={(event) =>
                setReport({ ...report, subject: event.target.value })
              }
            />
          </label>
          <label>
            Description
            <textarea
              rows={5}
              value={report.description}
              onChange={(event) =>
                setReport({ ...report, description: event.target.value })
              }
            />
          </label>
          <Button onClick={submitReport}>Submit report</Button>
        </section>
        <section className="general-settings-card resource-card">
          <p className="eyebrow">Help center</p>
          <h2>FAQs and documentation</h2>
          <details>
            <summary>How are double bookings prevented?</summary>
            <p>
              Each booking checks the selected date, time range, and court
              before confirmation.
            </p>
          </details>
          <details>
            <summary>Where are payment credentials saved?</summary>
            <p>
              Private credentials are stored as protected hosting secrets,
              outside the dashboard and database.
            </p>
          </details>
          <details>
            <summary>How do I customize my venue?</summary>
            <p>
              Upload a logo, choose a color preset, set operations, courts,
              pricing, trainers, and promotions.
            </p>
          </details>
          <a href="/owner#schedule">Booking operations documentation</a>
          <a href="/owner/tournaments">Tournament documentation</a>
          <a href="/owner/check-in">QR check-in documentation</a>
        </section>
        <section className="general-settings-card license-card">
          <p className="eyebrow">License</p>
          <div className="license-status">
            <h2>
              {settings.licenseStatus === 'active'
                ? 'Licensed venue'
                : 'Demo license'}
            </h2>
            <b>{settings.licenseStatus === 'active' ? 'ACTIVE' : 'TESTING'}</b>
          </div>
          <p>
            General settings are included now for testing. Commercial activation
            can unlock production branding, integrations, support, and updates.
          </p>
          <label>
            License key
            <Input
              value={settings.licenseKey ?? ''}
              placeholder="BOHOLPLAY-XXXX-XXXX"
              onChange={(event) =>
                setSettings({ ...settings, licenseKey: event.target.value })
              }
            />
          </label>
          <Button
            variant="outline"
            onClick={() => {
              setSettings({
                ...settings,
                licenseStatus: settings.licenseKey ? 'active' : 'demo',
              });
              setNotice(
                settings.licenseKey
                  ? 'Demo license marked active. Save to keep it.'
                  : 'Enter a test license key first.',
              );
            }}
          >
            Activate test license
          </Button>
          <Button onClick={save}>Save license</Button>
        </section>
      </div>
    </main>
  );
}
