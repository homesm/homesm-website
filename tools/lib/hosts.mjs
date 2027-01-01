// The service's names under the brand domain.
//
// The hosts under home-sm.com a page may name, home-sm.com itself aside:
// these by name; each relay, as <letter>.<group>.relay (a.eu1.relay), with a
// letter and a group as homesm-infra's relay_groups allows them; and staging,
// staging.home-sm.com, with the same names under it (api.staging.home-sm.com).
//
// HomeSM's documents name the service's domains, home-sm.com and myhome-sm.com,
// and use brand.example and mybrand.example in their examples. The site shows
// them as they are written; the check refuses a page that names a host the
// service does not have.

export const SERVICE_HOSTS = ['www', 'account', 'api', 'mcp', 'demo'];
const RELAY_HOST = /^[a-z]\.[a-z][a-z0-9]{1,15}\.relay$/;

// Whether the service has the host <name>.home-sm.com.
export const isServiceHost = (name) => {
  const host = name.toLowerCase().replace(/^staging$|\.staging$/, '');
  return host === '' || SERVICE_HOSTS.includes(host) || RELAY_HOST.test(host);
};
