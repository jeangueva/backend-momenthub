import QRCode from 'qrcode';
import { Event } from '../types';

class QRCodeService {
  private defaultSize: number;
  private defaultMargin: number;

  constructor() {
    this.defaultSize = parseInt(process.env.QR_CODE_SIZE || '300');
    this.defaultMargin = parseInt(process.env.QR_CODE_MARGIN || '2');
  }

  /**
   * Generar código QR para un evento
   */
  async generateEventQR(event: Event, options?: {
    size?: number;
    margin?: number;
    color?: string;
    backgroundColor?: string;
  }): Promise<{ dataUrl: string; svg: string }> {
    try {
      const size = options?.size || this.defaultSize;
      const margin = options?.margin || this.defaultMargin;
      const color = options?.color || '#000000';
      const backgroundColor = options?.backgroundColor || '#FFFFFF';

      const qrOptions: QRCode.QRCodeToDataURLOptions = {
        width: size,
        margin: margin,
        color: {
          dark: color,
          light: backgroundColor
        },
        errorCorrectionLevel: 'M'
      };

      const dataUrl = await QRCode.toDataURL(event.publicUrl, qrOptions);
      const svg = await QRCode.toString(event.publicUrl, {
        ...qrOptions,
        type: 'svg'
      });

      return { dataUrl, svg };
    } catch (error) {
      console.error('❌ Error al generar código QR:', error);
      throw new Error('Error al generar código QR');
    }
  }

  /**
   * Generar código QR para subida de archivos
   */
  async generateUploadQR(eventId: string, options?: {
    size?: number;
    margin?: number;
    color?: string;
    backgroundColor?: string;
  }): Promise<{ dataUrl: string; svg: string }> {
    try {
      const uploadUrl = `${process.env.API_URL}/api/public/upload/${eventId}`;
      const size = options?.size || this.defaultSize;
      const margin = options?.margin || this.defaultMargin;
      const color = options?.color || '#000000';
      const backgroundColor = options?.backgroundColor || '#FFFFFF';

      const qrOptions: QRCode.QRCodeToDataURLOptions = {
        width: size,
        margin: margin,
        color: {
          dark: color,
          light: backgroundColor
        },
        errorCorrectionLevel: 'M'
      };

      const dataUrl = await QRCode.toDataURL(uploadUrl, qrOptions);
      const svg = await QRCode.toString(uploadUrl, {
        ...qrOptions,
        type: 'svg'
      });

      return { dataUrl, svg };
    } catch (error) {
      console.error('❌ Error al generar código QR de subida:', error);
      throw new Error('Error al generar código QR de subida');
    }
  }

  /**
   * Generar código QR para galería pública
   */
  async generateGalleryQR(eventId: string, options?: {
    size?: number;
    margin?: number;
    color?: string;
    backgroundColor?: string;
  }): Promise<{ dataUrl: string; svg: string }> {
    try {
      const galleryUrl = `${process.env.API_URL}/api/public/gallery/${eventId}`;
      const size = options?.size || this.defaultSize;
      const margin = options?.margin || this.defaultMargin;
      const color = options?.color || '#000000';
      const backgroundColor = options?.backgroundColor || '#FFFFFF';

      const qrOptions: QRCode.QRCodeToDataURLOptions = {
        width: size,
        margin: margin,
        color: {
          dark: color,
          light: backgroundColor
        },
        errorCorrectionLevel: 'M'
      };

      const dataUrl = await QRCode.toDataURL(galleryUrl, qrOptions);
      const svg = await QRCode.toString(galleryUrl, {
        ...qrOptions,
        type: 'svg'
      });

      return { dataUrl, svg };
    } catch (error) {
      console.error('❌ Error al generar código QR de galería:', error);
      throw new Error('Error al generar código QR de galería');
    }
  }

  /**
   * Generar código QR personalizado
   */
  async generateCustomQR(
    data: string,
    options?: {
      size?: number;
      margin?: number;
      color?: string;
      backgroundColor?: string;
      errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
    }
  ): Promise<{ dataUrl: string; svg: string }> {
    try {
      const size = options?.size || this.defaultSize;
      const margin = options?.margin || this.defaultMargin;
      const color = options?.color || '#000000';
      const backgroundColor = options?.backgroundColor || '#FFFFFF';
      const errorCorrectionLevel = options?.errorCorrectionLevel || 'M';

      const qrOptions: QRCode.QRCodeToDataURLOptions = {
        width: size,
        margin: margin,
        color: {
          dark: color,
          light: backgroundColor
        },
        errorCorrectionLevel: errorCorrectionLevel
      };

      const dataUrl = await QRCode.toDataURL(data, qrOptions);
      const svg = await QRCode.toString(data, {
        ...qrOptions,
        type: 'svg'
      });

      return { dataUrl, svg };
    } catch (error) {
      console.error('❌ Error al generar código QR personalizado:', error);
      throw new Error('Error al generar código QR personalizado');
    }
  }

  /**
   * Generar código QR como buffer PNG
   */
  async generateQRBuffer(
    data: string,
    options?: {
      size?: number;
      margin?: number;
      color?: string;
      backgroundColor?: string;
    }
  ): Promise<Buffer> {
    try {
      const size = options?.size || this.defaultSize;
      const margin = options?.margin || this.defaultMargin;
      const color = options?.color || '#000000';
      const backgroundColor = options?.backgroundColor || '#FFFFFF';

      const qrOptions: QRCode.QRCodeToBufferOptions = {
        width: size,
        margin: margin,
        color: {
          dark: color,
          light: backgroundColor
        },
        errorCorrectionLevel: 'M'
      };

      return await QRCode.toBuffer(data, qrOptions);
    } catch (error) {
      console.error('❌ Error al generar buffer del código QR:', error);
      throw new Error('Error al generar buffer del código QR');
    }
  }

  /**
   * Generar múltiples códigos QR en lote
   */
  async generateBatchQR(
    dataArray: Array<{ id: string; data: string; options?: any }>,
    options?: {
      size?: number;
      margin?: number;
      color?: string;
      backgroundColor?: string;
    }
  ): Promise<Array<{ id: string; dataUrl: string; svg: string }>> {
    try {
      const results = await Promise.all(
        dataArray.map(async (item) => {
          const qrResult = await this.generateCustomQR(item.data, {
            ...options,
            ...item.options
          });

          return {
            id: item.id,
            ...qrResult
          };
        })
      );

      return results;
    } catch (error) {
      console.error('❌ Error al generar códigos QR en lote:', error);
      throw new Error('Error al generar códigos QR en lote');
    }
  }

  /**
   * Validar si una cadena puede ser codificada en QR
   */
  canEncode(data: string): boolean {
    try {
      // Verificar longitud máxima (depende del nivel de corrección de errores)
      const maxLength = 2334; // Para nivel M de corrección de errores
      return data.length <= maxLength;
    } catch (error) {
      return false;
    }
  }

  /**
   * Obtener información sobre el código QR
   */
  getQRInfo(data: string): {
    canEncode: boolean;
    estimatedSize: number;
    recommendedSize: number;
  } {
    const canEncode = this.canEncode(data);
    const estimatedSize = Math.ceil(data.length * 0.3) + 21; // Estimación aproximada
    const recommendedSize = Math.max(estimatedSize, this.defaultSize);

    return {
      canEncode,
      estimatedSize,
      recommendedSize
    };
  }
}

// Instancia singleton
export const qrCodeService = new QRCodeService();
