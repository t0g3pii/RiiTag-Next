import Head from 'next/head';
import { generateDefaultSeo, generateNextSeo } from 'next-seo/pages';

const TITLES = { titleTemplate: 'RiiTag | %s', defaultTitle: 'RiiTag' };

export function DefaultSeo(props) {
  return <Head>{generateDefaultSeo({ ...TITLES, ...props })}</Head>;
}

export function NextSeo(props) {
  return <Head>{generateNextSeo({ ...TITLES, ...props })}</Head>;
}
