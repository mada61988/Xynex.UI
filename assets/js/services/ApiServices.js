// assets/js/services/ApiServices.js

import { CONFIG } from '../config.js';

export class ApiService {
  static async getHeaders() {
    const headers = {
      'Content-Type': 'application/json',
      'ngrok-skip-browser-warning': 'true'
    };

    if (window.Clerk && window.Clerk.session) {
      try {
        const token = await window.Clerk.session.getToken();
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
      } catch (err) {
        console.warn("Could not retrieve Clerk session token:", err);
      }
    }

    return headers;
  }

  async getHeaders() {
    return ApiService.getHeaders();
  }

  async fetchUsers() {
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/users/`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async fetchChats({ workspaceId = 'all', channelId = 'all', limit = 10, offset = 0 } = {}) {
    const headers = await this.getHeaders();
    const params = new URLSearchParams({
      workspaceId: String(workspaceId),
      channelId: String(channelId),
      limit: String(limit),
      offset: String(offset)
    });

    const response = await fetch(`${CONFIG.API_BASE_URL}/chats?${params.toString()}`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async fetchChatDetails(chatId) {
    if (!chatId) {
      throw new Error("chatId is required to fetch chat details");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/chats/${encodeURIComponent(chatId)}`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async fetchChatMessages(chatId) {
    if (!chatId) return null;
    try {
      const headers = await this.getHeaders();
      const response = await fetch(`${CONFIG.API_BASE_URL}/chats/${encodeURIComponent(chatId)}/messages`, {
        method: 'GET',
        headers
      });

      if (!response.ok) {
        return null;
      }

      return await response.json();
    } catch (err) {
      console.warn("ApiService: fetchChatMessages failed:", err);
      return null;
    }
  }

  async fetchOrdersBySender(senderId) {
    if (!senderId) {
      throw new Error("senderId is required to fetch orders");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/orders/sender/${encodeURIComponent(senderId)}`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async fetchOrderById(orderId) {
    if (!orderId) {
      throw new Error("orderId is required to fetch order");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/orders/${encodeURIComponent(orderId)}`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async fetchUserMessagesCount(clerkId) {
    if (!clerkId) {
      throw new Error("clerkId is required to fetch messages count");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/users/${encodeURIComponent(clerkId)}/messages/count`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch messages count: ${response.statusText}`);
    }
    return await response.json();
  }

  // DEAD: Deprecated in favor of token-scoped fetchAllWorkspaces (GET /workspaces/).
  // Slated for complete removal in Phase 5.
  async fetchUserWorkspaces(clerkId) {
    return this.fetchAllWorkspaces();
  }

  async fetchAllWorkspaces() {
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/workspaces/`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    const data = await response.json();
    const workspaces = Array.isArray(data) ? data : [];
    // C2/S9: Strict raw-array parse, shallow copy, strip tokens from nested channels
    return workspaces.map(w => ({
      ...w,
      channels: Array.isArray(w.channels) ? w.channels.map(ch => {
        const safeCh = { ...ch };
        delete safeCh.pageAccessToken;
        delete safeCh.page_access_token;
        delete safeCh.accessToken;
        return safeCh;
      }) : []
    }));
  }

  async fetchUserProfiles(clerkId) {
    return this.fetchUserWorkspaces(clerkId);
  }

  async fetchWorkspaceChannels(workspaceId) {
    if (!workspaceId) {
      throw new Error("workspaceId is required to fetch workspace channels");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/channels/workspace/${encodeURIComponent(workspaceId)}`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    const data = await response.json();
    const channels = Array.isArray(data) ? data : [];
    // C1: Strict parse snake_case raw array, strip page_access_token
    return channels.map(ch => {
      const safeCh = { ...ch };
      delete safeCh.page_access_token;
      delete safeCh.pageAccessToken;
      delete safeCh.accessToken;
      return safeCh;
    });
  }

  async getMetaAuthUrl(workspaceId) {
    if (!workspaceId) {
      throw new Error("workspaceId is required to generate Meta auth URL");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/channels/meta/auth-url?workspaceId=${encodeURIComponent(workspaceId)}`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async exchangeMetaOAuthCode(code, state) {
    if (!code) {
      throw new Error("Authorization code is required");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/channels/meta/callback`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ code, state })
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async connectMetaPage({ sessionId, pageId, instagramAccountId }) {
    if (!sessionId) {
      throw new Error("sessionId is required");
    }
    if (!pageId) {
      throw new Error("pageId is required");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/channels/meta/connect`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sessionId,
        pageId,
        instagramAccountId: instagramAccountId || undefined
      })
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async fetchWorkspaceMessagesCount(workspaceId) {
    if (!workspaceId) {
      throw new Error("workspaceId is required to fetch workspace messages");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/chats/workspace/${encodeURIComponent(workspaceId)}/messages`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async fetchUserDmToCheckout(clerkId) {
    if (!clerkId) {
      throw new Error("clerkId is required to fetch DM to checkout rate");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/users/${encodeURIComponent(clerkId)}/dm-to-checkouts/`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async fetchWorkspaceDmToCheckout(workspaceId) {
    if (!workspaceId) {
      throw new Error("workspaceId is required to fetch DM to checkout rate");
    }
    const headers = await this.getHeaders();
    let response;
    try {
      response = await fetch(`${CONFIG.API_BASE_URL}/workspaces/${encodeURIComponent(workspaceId)}/dm-to-checkouts/`, {
        method: 'GET',
        headers
      });
      if (response.status === 404) {
        response = await fetch(`${CONFIG.API_BASE_URL}/workspace/${encodeURIComponent(workspaceId)}/dm-to-checkouts/`, {
          method: 'GET',
          headers
        });
      }
    } catch (e) {
      response = await fetch(`${CONFIG.API_BASE_URL}/workspace/${encodeURIComponent(workspaceId)}/dm-to-checkouts/`, {
        method: 'GET',
        headers
      });
    }

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async fetchUserTotalSales(clerkId) {
    if (!clerkId) {
      throw new Error("clerkId is required to fetch total sales");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/users/${encodeURIComponent(clerkId)}/total-sales`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async fetchWorkspaceTotalSales(workspaceId) {
    if (!workspaceId) {
      throw new Error("workspaceId is required to fetch workspace sales");
    }
    const headers = await this.getHeaders();
    let response;
    try {
      response = await fetch(`${CONFIG.API_BASE_URL}/workspaces/${encodeURIComponent(workspaceId)}/total-sales`, {
        method: 'GET',
        headers
      });
      if (response.status === 404) {
        response = await fetch(`${CONFIG.API_BASE_URL}/workspace/${encodeURIComponent(workspaceId)}/total-sales`, {
          method: 'GET',
          headers
        });
      }
    } catch (e) {
      response = await fetch(`${CONFIG.API_BASE_URL}/workspace/${encodeURIComponent(workspaceId)}/total-sales`, {
        method: 'GET',
        headers
      });
    }

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async createWorkspace(workspaceData) {
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/workspaces/`, {
      method: 'POST',
      headers,
      body: JSON.stringify(workspaceData)
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async fetchUserPlacedOrders(clerkId) {
    if (!clerkId) {
      throw new Error("clerkId is required to fetch placed orders");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/orders/user/${encodeURIComponent(clerkId)}/placed-orders`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async fetchWorkspacePlacedOrders(param1, param2) {
    let clerkId = param2 ? param1 : (window.Clerk?.user?.id || null);
    let workspaceId = param2 ? param2 : param1;

    if (!clerkId || !workspaceId) {
      throw new Error("clerkId and workspaceId are required to fetch workspace placed orders");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/orders/user/${encodeURIComponent(clerkId)}/workspace/${encodeURIComponent(workspaceId)}/placed-orders`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async fetchRoles() {
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/users/roles`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }
      const err = new Error(serverMessage || `Failed to fetch roles: ${response.statusText}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    const data = await response.json();
    if (!data || !Array.isArray(data.roles)) {
      throw new Error("Invalid roles response from server");
    }
    return data.roles;
  }

  async updateUserRole(userId, role) {
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/users/${userId}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ role })
    });

    if (!response.ok) {
      throw new Error(`Failed to update user role: ${response.statusText}`);
    }

    return await response.json();
  }

  async updateChannelStatus(channelId, isActive, { timeout = 15000 } = {}) {
    if (!channelId) {
      throw new Error("channelId is required to update channel status");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const headers = await this.getHeaders();
      const response = await fetch(`${CONFIG.API_BASE_URL}/channels/${encodeURIComponent(channelId)}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ isActive: Boolean(isActive) }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        let serverMessage = response.statusText;
        try {
          const errorData = await response.json();
          serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
        } catch (e) {
          try {
            const text = await response.text();
            if (text) serverMessage = text;
          } catch (_) {}
        }

        const err = new Error(serverMessage || `Request failed with status ${response.status}`);
        err.status = response.status;
        err.serverMessage = serverMessage;
        throw err;
      }

      return await response.json();
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        const timeoutErr = new Error('Cannot connect to server. Request timed out.');
        timeoutErr.isTimeout = true;
        timeoutErr.serverMessage = 'Cannot connect to server. Request timed out.';
        throw timeoutErr;
      }
      throw err;
    }
  }

  async updateWorkspace(workspaceId, updateData) {
    if (!workspaceId) {
      throw new Error("workspaceId is required to update workspace");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/workspaces/${encodeURIComponent(workspaceId)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(updateData)
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async deleteChannel(channelId) {
    if (!channelId) {
      throw new Error("channelId is required to delete channel");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/channels/${encodeURIComponent(channelId)}`, {
      method: 'DELETE',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json().catch(() => ({ success: true }));
  }

  async fetchWorkspaceProducts(workspaceId) {
    if (!workspaceId) {
      throw new Error("workspaceId is required to fetch products");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/products/workspace/${encodeURIComponent(workspaceId)}`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Request failed with status ${response.status}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async createProduct(productData) {
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/products/`, {
      method: 'POST',
      headers,
      body: JSON.stringify(productData)
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      let errorData = null;
      try {
        errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Failed to create product: ${response.statusText}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      err.errors = Array.isArray(errorData?.errors) ? errorData.errors : [];
      throw err;
    }

    return await response.json();
  }

  async updateProduct(productId, productData) {
    if (!productId) {
      throw new Error("productId is required to update product");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/products/${encodeURIComponent(productId)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(productData)
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Failed to update product: ${response.statusText}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async deleteProduct(productId) {
    if (!productId) {
      throw new Error("productId is required to delete product");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/products/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Failed to delete product: ${response.statusText}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json().catch(() => ({ success: true }));
  }

  /**
   * Adds an attribute (or multiple) to a product
   * POST /products/:id/attributes
   */
  async addProductAttribute(productId, attributeData) {
    if (!productId) {
      throw new Error("productId is required to add product attribute");
    }
    const headers = await this.getHeaders();
    const payload = typeof attributeData === 'string' ? { attribute: attributeData } : attributeData;
    const response = await fetch(`${CONFIG.API_BASE_URL}/products/${encodeURIComponent(productId)}/attributes`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Failed to add attribute: ${response.statusText}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  /**
   * Updates an existing attribute of a product
   * PUT /products/:id/attributes/:attribute or PUT /products/:id/attributes
   */
  async updateProductAttribute(productId, oldAttribute, newAttribute) {
    if (!productId) {
      throw new Error("productId is required to update product attribute");
    }
    const headers = await this.getHeaders();
    const url = oldAttribute 
      ? `${CONFIG.API_BASE_URL}/products/${encodeURIComponent(productId)}/attributes/${encodeURIComponent(oldAttribute)}`
      : `${CONFIG.API_BASE_URL}/products/${encodeURIComponent(productId)}/attributes`;

    const payload = {
      oldAttribute,
      newAttribute: typeof newAttribute === 'string' ? newAttribute : (newAttribute?.newAttribute || newAttribute?.value)
    };

    const response = await fetch(url, {
      method: 'PUT',
      headers,
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Failed to update attribute: ${response.statusText}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  /**
   * Deletes an attribute from a product
   * DELETE /products/:id/attributes/:attribute
   */
  async deleteProductAttribute(productId, attribute) {
    if (!productId) {
      throw new Error("productId is required to delete product attribute");
    }
    if (!attribute) {
      throw new Error("attribute is required to delete product attribute");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/products/${encodeURIComponent(productId)}/attributes/${encodeURIComponent(attribute)}`, {
      method: 'DELETE',
      headers
    });

    if (!response.ok) {
      let serverMessage = response.statusText;
      try {
        const errorData = await response.json();
        serverMessage = errorData.message || errorData.error || errorData.detail || JSON.stringify(errorData);
      } catch (e) {
        try {
          const text = await response.text();
          if (text) serverMessage = text;
        } catch (_) {}
      }

      const err = new Error(serverMessage || `Failed to delete attribute: ${response.statusText}`);
      err.status = response.status;
      err.serverMessage = serverMessage;
      throw err;
    }

    return await response.json();
  }

  async _handleErrorResponse(response) {
    let serverMessage = response.statusText;
    let errors = [];
    try {
      const errorData = await response.json();
      serverMessage = errorData.message || errorData.error || errorData.detail || serverMessage;
      if (Array.isArray(errorData.errors)) {
        errors = errorData.errors;
      }
    } catch (e) {
      try {
        const text = await response.text();
        if (text) serverMessage = text;
      } catch (_) {}
    }

    const err = new Error(serverMessage || `Request failed with status ${response.status}`);
    err.status = response.status;
    err.message = serverMessage || `Request failed with status ${response.status}`;
    err.serverMessage = serverMessage;
    err.errors = errors;
    throw err;
  }

  async fetchBrandDefinitions(appliesTo = 'product') {
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/prompt-sections/definitions?appliesTo=${encodeURIComponent(appliesTo)}`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      await this._handleErrorResponse(response);
    }

    return await response.json();
  }

  async fetchWorkspaceSections(workspaceId) {
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/workspaces/${encodeURIComponent(workspaceId)}/sections`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      await this._handleErrorResponse(response);
    }

    return await response.json();
  }

  async saveWorkspaceSection(workspaceId, sectionKey, data) {
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/workspaces/${encodeURIComponent(workspaceId)}/sections/${encodeURIComponent(sectionKey)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ data })
    });

    if (!response.ok) {
      await this._handleErrorResponse(response);
    }

    return await response.json();
  }

  async fetchOnboardingStatus(workspaceId) {
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/workspaces/${encodeURIComponent(workspaceId)}/onboarding-status`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      await this._handleErrorResponse(response);
    }

    return await response.json();
  }

  async fetchPromptPreview(workspaceId) {
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/workspaces/${encodeURIComponent(workspaceId)}/prompt/preview`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      await this._handleErrorResponse(response);
    }

    return await response.json();
  }

  async activateWorkspace(workspaceId) {
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/workspaces/${encodeURIComponent(workspaceId)}/activate`, {
      method: 'POST',
      headers
    });

    if (!response.ok) {
      await this._handleErrorResponse(response);
    }

    return await response.json();
  }

  async fetchWorkspace(workspaceId) {
    if (!workspaceId) {
      throw new Error("workspaceId is required to fetch workspace");
    }
    const headers = await this.getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}/workspaces/${encodeURIComponent(workspaceId)}`, {
      method: 'GET',
      headers
    });

    if (!response.ok) {
      await this._handleErrorResponse(response);
    }

    return await response.json();
  }

  async fetchWorkspaceById(workspaceId) {
    return this.fetchWorkspace(workspaceId);
  }
}
