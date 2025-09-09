import AWS from 'aws-sdk';
import { WasabiConfig } from '../types';

class WasabiService {
  private s3: AWS.S3;
  private bucketName: string;
  private region: string;
  private endpoint: string;

  constructor() {
    this.bucketName = process.env.WASABI_BUCKET_NAME || '';
    this.region = process.env.WASABI_REGION || 'us-east-1';
    this.endpoint = process.env.WASABI_ENDPOINT || 'https://s3.us-east-1.wasabisys.com';

    this.s3 = new AWS.S3({
      accessKeyId: process.env.WASABI_ACCESS_KEY_ID,
      secretAccessKey: process.env.WASABI_SECRET_ACCESS_KEY,
      region: this.region,
      endpoint: this.endpoint,
      s3ForcePathStyle: true,
      signatureVersion: 'v4'
    });
  }

  /**
   * Inicializar el servicio de Wasabi
   */
  async initialize(): Promise<void> {
    try {
      // Verificar que el bucket existe
      await this.s3.headBucket({ Bucket: this.bucketName }).promise();
      console.log(`✅ Bucket de Wasabi verificado: ${this.bucketName}`);
    } catch (error) {
      console.error('❌ Error al verificar bucket de Wasabi:', error);
      throw new Error('No se pudo conectar a Wasabi S3');
    }
  }

  /**
   * Subir un archivo a Wasabi
   */
  async uploadFile(
    file: Buffer,
    key: string,
    contentType: string,
    metadata?: Record<string, string>
  ): Promise<{ url: string; key: string; size: number }> {
    try {
      const params: AWS.S3.PutObjectRequest = {
        Bucket: this.bucketName,
        Key: key,
        Body: file,
        ContentType: contentType,
        Metadata: metadata,
        ACL: 'public-read'
      };

      const result = await this.s3.upload(params).promise();
      
      return {
        url: result.Location,
        key: result.Key,
        size: file.length
      };
    } catch (error) {
      console.error('❌ Error al subir archivo a Wasabi:', error);
      throw new Error('Error al subir archivo al almacenamiento');
    }
  }

  /**
   * Descargar un archivo de Wasabi
   */
  async downloadFile(key: string): Promise<Buffer> {
    try {
      const params: AWS.S3.GetObjectRequest = {
        Bucket: this.bucketName,
        Key: key
      };

      const result = await this.s3.getObject(params).promise();
      
      if (!result.Body) {
        throw new Error('Archivo no encontrado');
      }

      return result.Body as Buffer;
    } catch (error) {
      console.error('❌ Error al descargar archivo de Wasabi:', error);
      throw new Error('Error al descargar archivo del almacenamiento');
    }
  }

  /**
   * Eliminar un archivo de Wasabi
   */
  async deleteFile(key: string): Promise<void> {
    try {
      const params: AWS.S3.DeleteObjectRequest = {
        Bucket: this.bucketName,
        Key: key
      };

      await this.s3.deleteObject(params).promise();
    } catch (error) {
      console.error('❌ Error al eliminar archivo de Wasabi:', error);
      throw new Error('Error al eliminar archivo del almacenamiento');
    }
  }

  /**
   * Obtener la URL pública de un archivo
   */
  getPublicUrl(key: string): string {
    return `${this.endpoint}/${this.bucketName}/${key}`;
  }

  /**
   * Obtener la URL firmada de un archivo (para acceso privado)
   */
  async getSignedUrl(key: string, expiresIn: number = 3600): Promise<string> {
    try {
      const params: AWS.S3.GetObjectRequest = {
        Bucket: this.bucketName,
        Key: key
      };

      return await this.s3.getSignedUrlPromise('getObject', {
        ...params,
        Expires: expiresIn
      });
    } catch (error) {
      console.error('❌ Error al generar URL firmada:', error);
      throw new Error('Error al generar URL firmada');
    }
  }

  /**
   * Verificar si un archivo existe
   */
  async fileExists(key: string): Promise<boolean> {
    try {
      await this.s3.headObject({
        Bucket: this.bucketName,
        Key: key
      }).promise();
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Obtener metadatos de un archivo
   */
  async getFileMetadata(key: string): Promise<AWS.S3.HeadObjectOutput> {
    try {
      const params: AWS.S3.HeadObjectRequest = {
        Bucket: this.bucketName,
        Key: key
      };

      return await this.s3.headObject(params).promise();
    } catch (error) {
      console.error('❌ Error al obtener metadatos del archivo:', error);
      throw new Error('Error al obtener metadatos del archivo');
    }
  }

  /**
   * Copiar un archivo dentro del mismo bucket
   */
  async copyFile(sourceKey: string, destinationKey: string): Promise<void> {
    try {
      const params: AWS.S3.CopyObjectRequest = {
        Bucket: this.bucketName,
        CopySource: `${this.bucketName}/${sourceKey}`,
        Key: destinationKey,
        ACL: 'public-read'
      };

      await this.s3.copyObject(params).promise();
    } catch (error) {
      console.error('❌ Error al copiar archivo:', error);
      throw new Error('Error al copiar archivo');
    }
  }

  /**
   * Listar archivos en un directorio
   */
  async listFiles(prefix: string, maxKeys: number = 1000): Promise<AWS.S3.ListObjectsV2Output> {
    try {
      const params: AWS.S3.ListObjectsV2Request = {
        Bucket: this.bucketName,
        Prefix: prefix,
        MaxKeys: maxKeys
      };

      return await this.s3.listObjectsV2(params).promise();
    } catch (error) {
      console.error('❌ Error al listar archivos:', error);
      throw new Error('Error al listar archivos');
    }
  }

  /**
   * Obtener estadísticas del bucket
   */
  async getBucketStats(): Promise<{
    totalObjects: number;
    totalSize: number;
    lastModified: Date;
  }> {
    try {
      const objects = await this.listFiles('', 1000);
      let totalSize = 0;
      let lastModified = new Date(0);

      if (objects.Contents) {
        objects.Contents.forEach(obj => {
          if (obj.Size) totalSize += obj.Size;
          if (obj.LastModified && obj.LastModified > lastModified) {
            lastModified = obj.LastModified;
          }
        });
      }

      return {
        totalObjects: objects.KeyCount || 0,
        totalSize,
        lastModified
      };
    } catch (error) {
      console.error('❌ Error al obtener estadísticas del bucket:', error);
      throw new Error('Error al obtener estadísticas del bucket');
    }
  }

  /**
   * Limpiar archivos expirados
   */
  async cleanupExpiredFiles(expirationDays: number = 30): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - expirationDays);

      const objects = await this.listFiles('', 1000);
      let deletedCount = 0;

      if (objects.Contents) {
        for (const obj of objects.Contents) {
          if (obj.LastModified && obj.LastModified < cutoffDate) {
            await this.deleteFile(obj.Key!);
            deletedCount++;
          }
        }
      }

      return deletedCount;
    } catch (error) {
      console.error('❌ Error al limpiar archivos expirados:', error);
      throw new Error('Error al limpiar archivos expirados');
    }
  }
}

// Instancia singleton
export const wasabiService = new WasabiService();

// Función de inicialización
export const initializeWasabi = async (): Promise<void> => {
  await wasabiService.initialize();
};
