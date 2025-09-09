import Redis from 'redis';
import { RedisConfig } from '../types';

class RedisService {
  private client: Redis.RedisClientType;
  private isConnected: boolean = false;

  constructor() {
    const config: RedisConfig = {
      url: process.env.REDIS_URL || 'redis://localhost:6379',
      password: process.env.REDIS_PASSWORD
    };

    this.client = Redis.createClient({
      url: config.url,
      password: config.password,
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 10) {
            console.error('❌ Demasiados intentos de reconexión a Redis');
            return new Error('Demasiados intentos de reconexión');
          }
          return Math.min(retries * 100, 3000);
        }
      }
    });

    this.setupEventHandlers();
  }

  /**
   * Configurar manejadores de eventos de Redis
   */
  private setupEventHandlers(): void {
    this.client.on('connect', () => {
      console.log('🔄 Conectando a Redis...');
    });

    this.client.on('ready', () => {
      this.isConnected = true;
      console.log('✅ Redis conectado y listo');
    });

    this.client.on('error', (error) => {
      this.isConnected = false;
      console.error('❌ Error de Redis:', error);
    });

    this.client.on('end', () => {
      this.isConnected = false;
      console.log('🔌 Conexión a Redis cerrada');
    });

    this.client.on('reconnecting', () => {
      console.log('🔄 Reconectando a Redis...');
    });
  }

  /**
   * Inicializar el servicio de Redis
   */
  async initialize(): Promise<void> {
    try {
      await this.client.connect();
      
      // Probar la conexión
      await this.client.ping();
      
      console.log('✅ Servicio de Redis inicializado correctamente');
    } catch (error) {
      console.error('❌ Error al inicializar Redis:', error);
      throw new Error('No se pudo conectar a Redis');
    }
  }

  /**
   * Obtener valor de una clave
   */
  async get(key: string): Promise<string | null> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      return await this.client.get(key);
    } catch (error) {
      console.error(`❌ Error al obtener clave ${key}:`, error);
      return null;
    }
  }

  /**
   * Establecer valor de una clave
   */
  async set(key: string, value: string, ttl?: number): Promise<boolean> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      if (ttl) {
        await this.client.setEx(key, ttl, value);
      } else {
        await this.client.set(key, value);
      }
      
      return true;
    } catch (error) {
      console.error(`❌ Error al establecer clave ${key}:`, error);
      return false;
    }
  }

  /**
   * Eliminar una clave
   */
  async del(key: string): Promise<boolean> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      const result = await this.client.del(key);
      return result > 0;
    } catch (error) {
      console.error(`❌ Error al eliminar clave ${key}:`, error);
      return false;
    }
  }

  /**
   * Verificar si una clave existe
   */
  async exists(key: string): Promise<boolean> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      const result = await this.client.exists(key);
      return result > 0;
    } catch (error) {
      console.error(`❌ Error al verificar existencia de clave ${key}:`, error);
      return false;
    }
  }

  /**
   * Establecer tiempo de vida de una clave
   */
  async expire(key: string, seconds: number): Promise<boolean> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      const result = await this.client.expire(key, seconds);
      return result;
    } catch (error) {
      console.error(`❌ Error al establecer TTL para clave ${key}:`, error);
      return false;
    }
  }

  /**
   * Obtener tiempo de vida restante de una clave
   */
  async ttl(key: string): Promise<number> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      return await this.client.ttl(key);
    } catch (error) {
      console.error(`❌ Error al obtener TTL para clave ${key}:`, error);
      return -1;
    }
  }

  /**
   * Incrementar valor de una clave
   */
  async incr(key: string): Promise<number | null> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      return await this.client.incr(key);
    } catch (error) {
      console.error(`❌ Error al incrementar clave ${key}:`, error);
      return null;
    }
  }

  /**
   * Incrementar valor de una clave por un número específico
   */
  async incrBy(key: string, increment: number): Promise<number | null> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      return await this.client.incrBy(key, increment);
    } catch (error) {
      console.error(`❌ Error al incrementar clave ${key} por ${increment}:`, error);
      return null;
    }
  }

  /**
   * Decrementar valor de una clave
   */
  async decr(key: string): Promise<number | null> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      return await this.client.decr(key);
    } catch (error) {
      console.error(`❌ Error al decrementar clave ${key}:`, error);
      return null;
    }
  }

  /**
   * Agregar elemento a una lista
   */
  async lpush(key: string, value: string): Promise<number | null> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      return await this.client.lPush(key, value);
    } catch (error) {
      console.error(`❌ Error al agregar elemento a lista ${key}:`, error);
      return null;
    }
  }

  /**
   * Obtener elementos de una lista
   */
  async lrange(key: string, start: number, stop: number): Promise<string[]> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      return await this.client.lRange(key, start, stop);
    } catch (error) {
      console.error(`❌ Error al obtener elementos de lista ${key}:`, error);
      return [];
    }
  }

  /**
   * Agregar elemento a un conjunto
   */
  async sadd(key: string, value: string): Promise<number | null> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      return await this.client.sAdd(key, value);
    } catch (error) {
      console.error(`❌ Error al agregar elemento a conjunto ${key}:`, error);
      return null;
    }
  }

  /**
   * Verificar si un elemento existe en un conjunto
   */
  async sismember(key: string, value: string): Promise<boolean> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      return await this.client.sIsMember(key, value);
    } catch (error) {
      console.error(`❌ Error al verificar membresía en conjunto ${key}:`, error);
      return false;
    }
  }

  /**
   * Establecer múltiples claves-valores
   */
  async mset(keyValues: Record<string, string>): Promise<boolean> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      await this.client.mSet(keyValues);
      return true;
    } catch (error) {
      console.error('❌ Error al establecer múltiples claves:', error);
      return false;
    }
  }

  /**
   * Obtener múltiples valores
   */
  async mget(keys: string[]): Promise<(string | null)[]> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      return await this.client.mGet(keys);
    } catch (error) {
      console.error('❌ Error al obtener múltiples claves:', error);
      return keys.map(() => null);
    }
  }

  /**
   * Buscar claves por patrón
   */
  async keys(pattern: string): Promise<string[]> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      return await this.client.keys(pattern);
    } catch (error) {
      console.error(`❌ Error al buscar claves con patrón ${pattern}:`, error);
      return [];
    }
  }

  /**
   * Obtener información del servidor Redis
   */
  async info(): Promise<Record<string, string> | null> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      const info = await this.client.info();
      const lines = info.split('\r\n');
      const result: Record<string, string> = {};
      
      for (const line of lines) {
        if (line.includes(':')) {
          const [key, value] = line.split(':');
          if (key && value) {
            result[key] = value;
          }
        }
      }
      
      return result;
    } catch (error) {
      console.error('❌ Error al obtener información de Redis:', error);
      return null;
    }
  }

  /**
   * Limpiar todas las claves (¡CUIDADO!)
   */
  async flushall(): Promise<boolean> {
    try {
      if (!this.isConnected) {
        throw new Error('Redis no está conectado');
      }
      
      await this.client.flushAll();
      return true;
    } catch (error) {
      console.error('❌ Error al limpiar Redis:', error);
      return false;
    }
  }

  /**
   * Cerrar conexión a Redis
   */
  async disconnect(): Promise<void> {
    try {
      if (this.isConnected) {
        await this.client.quit();
        this.isConnected = false;
        console.log('✅ Conexión a Redis cerrada correctamente');
      }
    } catch (error) {
      console.error('❌ Error al cerrar conexión a Redis:', error);
    }
  }

  /**
   * Obtener estado de conexión
   */
  getConnectionStatus(): boolean {
    return this.isConnected;
  }
}

// Instancia singleton
export const redisService = new RedisService();

// Función de inicialización
export const initializeRedis = async (): Promise<void> => {
  await redisService.initialize();
};
