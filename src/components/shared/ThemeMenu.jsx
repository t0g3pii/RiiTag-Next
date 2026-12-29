import { useEffect, useState } from 'react';
import { NavDropdown } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCircleHalfStroke,
  faMoon,
  faSun,
} from '@fortawesome/free-solid-svg-icons';
import { applyTheme, getStoredTheme, storeTheme } from '@/lib/theme';

const THEMES = [
  { value: 'light', label: 'Light', icon: faSun },
  { value: 'dark', label: 'Dark', icon: faMoon },
  { value: 'system', label: 'System', icon: faCircleHalfStroke },
];

function ThemeMenu() {
  // The stored choice is only known in the browser
  const [theme, setTheme] = useState('dark');
  const current = THEMES.find(({ value }) => value === theme);

  useEffect(() => setTheme(getStoredTheme()), []);

  useEffect(() => {
    if (theme !== 'system') {
      return () => {};
    }

    const media = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => applyTheme('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [theme]);

  const choose = (value) => {
    setTheme(value);
    storeTheme(value);
    applyTheme(value);
  };

  return (
    <NavDropdown
      align="end"
      className="me-lg-2"
      title={
        <>
          <FontAwesomeIcon icon={current.icon} />
          <span className="visually-hidden">Theme</span>
        </>
      }
    >
      {THEMES.map(({ value, label, icon }) => (
        <NavDropdown.Item
          key={value}
          as="button"
          active={value === theme}
          onClick={() => choose(value)}
        >
          <FontAwesomeIcon className="me-2" icon={icon} />
          {label}
        </NavDropdown.Item>
      ))}
    </NavDropdown>
  );
}

export default ThemeMenu;
