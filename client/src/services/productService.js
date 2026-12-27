import api from "./api";

export const createProduct = async (productData) => {
  const response = await api.post("/products", productData);
  return response.data;
};

export const getProducts = async (params = {}, options = {}) => {
  const response = await api.get("/products", { params, timeout: 8000, ...options });
  return response.data;
};

export const getProductById = async (id, options = {}) => {
  const response = await api.get(`/products/${id}`, options);
  return response.data;
};

export const updateProduct = async (id, productData) => {
  const response = await api.put(`/products/${id}`, productData);
  return response.data;
};

export const updateProductStock = async (id, stockData) => {
  const response = await api.patch(`/products/${id}/stock`, stockData);
  return response.data;
};

export const deleteProduct = async (id) => {
  const response = await api.delete(`/products/${id}`);
  return response.data;
};

export const getPublicShopProducts = async (shopId, params = {}, options = {}) => {
  const response = await api.get(`/products/public/shop/${shopId}`, { params, timeout: 8000, ...options });
  return response.data;
};

// Upload product photo to server for automatic EXIF-stripped WebP conversion (400w + 800w)
export const uploadProductImage = async (file, folder = "products") => {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("folder", folder);

  const response = await api.post("/uploads/image", formData, {
    timeout: 30_000,
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};
