/**
 * Huawei FusionSolar Northbound API client.
 * Authentication: login token + XSRF from cookies.
 * Data: getStationRealKpi for real-time power (see INTEGRATION_STRATEGY.md).
 */
import axios from 'axios';

const DEFAULT_BASE = 'https://eu5.fusionsolar.huawei.com';

export class FusionSolarClient {
  constructor(options = {}) {
    this.baseUrl = (options.baseUrl || process.env.FUSIONSOLAR_BASE_URL || DEFAULT_BASE).replace(/\/$/, '');
    this.username = options.username || process.env.FUSIONSOLAR_USERNAME;
    this.password = options.password || process.env.FUSIONSOLAR_PASSWORD;
    this.token = null;
    this.xsrfToken = null;
    this.cookieJar = null;
  }

  /** POST to thirdData API with auth */
  async _request(path, body) {
    const url = `${this.baseUrl}${path}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(this.token && { 'XSRF-TOKEN': this.xsrfToken }),
      ...(this.cookieJar && { Cookie: this.cookieJar }),
    };
    const res = await axios.post(url, body, {
      headers,
      maxRedirects: 0,
      validateStatus: (s) => s < 400,
    });
    const setCookie = res.headers['set-cookie'];
    if (Array.isArray(setCookie)) {
      this.cookieJar = setCookie.map((c) => c.split(';')[0]).join('; ');
    }
    const data = res.data || {};
    if (data.failCode && data.failCode !== 0) {
      const err = new Error(data.message || `API failCode ${data.failCode}`);
      err.failCode = data.failCode;
      throw err;
    }
    return data;
  }

  /**
   * 1. Authentication: login to obtain token and XSRF for subsequent calls.
   */
  async login() {
    if (!this.username || !this.password) {
      throw new Error('FUSIONSOLAR_USERNAME and FUSIONSOLAR_PASSWORD are required');
    }
    const data = await this._request('/thirdData/login', {
      userName: this.username,
      systemCode: this.password,
    });
    this.token = data.data?.token ?? data.data;
    this.xsrfToken = data.data?.xsrfToken ?? data.data?.xsrf ?? this.xsrfToken;
    if (!this.token) {
      throw new Error('Login did not return a token');
    }
    return this.token;
  }

  /**
   * 3. Data mapping: getStationRealKpi – real-time power generation per station.
   * Returns data for use in heating logic (power in W/kW).
   */
  async getStationRealKpi(stationCode) {
    if (!this.token) await this.login();
    const data = await this._request('/thirdData/getStationRealKpi', {
      stationCodes: String(stationCode),
    });
    return data.data?.list ?? data.data ?? [];
  }

  /** Optional: list plants for the account (for onboarding stations) */
  async getStationList() {
    if (!this.token) await this.login();
    const data = await this._request('/thirdData/getStationList', {});
    return data.data?.list ?? data.data ?? [];
  }
}

export default FusionSolarClient;
