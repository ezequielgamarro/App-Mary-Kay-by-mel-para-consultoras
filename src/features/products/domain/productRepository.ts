import type { RepoResult } from '@/core/data/repoResult';

import type { Product, ProductInput } from './product';
import type { StockCost, StockLot } from './stockLot';

export type { RepoResult };

/** Contrato de acceso a datos de productos: la UI y los hooks solo conocen esta interfaz. */
export interface ProductRepository {
  list(): Promise<RepoResult<Product[]>>;
  get(id: string): Promise<RepoResult<Product | null>>;
  create(input: ProductInput): Promise<RepoResult<Product>>;
  /** Alta de varios productos en una sola llamada; devuelve cuántos se crearon. */
  createMany(inputs: ProductInput[]): Promise<RepoResult<number>>;
  update(id: string, input: ProductInput): Promise<RepoResult<Product>>;
  /** Cambia solo la cantidad en existencia (por ejemplo, con − y + desde el catálogo). */
  setStock(id: string, stock: number): Promise<RepoResult<Product>>;
  /** Suma unidades en un lote nuevo, con el descuento con que se compraron o un costo escrito. */
  addStock(productId: string, cantidad: number, cost: StockCost): Promise<RepoResult<null>>;
  /** Lotes con unidades, del más viejo al más nuevo (el orden en que se van vendiendo). */
  listLots(productId: string): Promise<RepoResult<StockLot[]>>;
  /** Corrige el costo de un lote (con descuento o con costo escrito). */
  setLotCost(lotId: string, cost: StockCost): Promise<RepoResult<null>>;
  remove(id: string): Promise<RepoResult<null>>;
  /** Sube una imagen local ya comprimida a la carpeta de la consultora y devuelve su ruta. */
  uploadImage(localUri: string): Promise<RepoResult<string>>;
  removeImage(path: string): Promise<RepoResult<null>>;
  /** URLs temporales para mostrar imágenes del bucket privado, indexadas por ruta. */
  signedImageUrls(paths: string[]): Promise<RepoResult<Record<string, string>>>;
}
