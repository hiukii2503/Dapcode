package com.dapcode.backend_core.config;

import java.time.Duration;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.support.SimpleValueWrapper;

public class BoundedCacheManager implements CacheManager {

    private final ConcurrentMap<String, Cache> caches = new ConcurrentHashMap<>();
    private final int maxEntries;
    private final long ttlMillis;

    public BoundedCacheManager(int maxEntries, Duration ttl, String... cacheNames) {
        this.maxEntries = maxEntries;
        this.ttlMillis = ttl.toMillis();
        for (String name : cacheNames) {
            caches.put(name, new BoundedTtlCache(name, maxEntries, this.ttlMillis));
        }
    }

    @Override
    public Cache getCache(String name) {
        return caches.computeIfAbsent(name, n -> new BoundedTtlCache(n, maxEntries, ttlMillis));
    }

    @Override
    public Collection<String> getCacheNames() {
        return Collections.unmodifiableSet(caches.keySet());
    }

    private static final class BoundedTtlCache implements Cache {
        private record CacheEntry(Object value, long expiresAt) {
            boolean isExpired(long now) {
                return now > expiresAt;
            }
        }

        private final String name;
        private final long ttlMillis;
        private final Map<Object, CacheEntry> store;

        BoundedTtlCache(String name, int maxEntries, long ttlMillis) {
            this.name = name;
            this.ttlMillis = ttlMillis;
            this.store = Collections.synchronizedMap(new LinkedHashMap<>(64, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<Object, CacheEntry> eldest) {
                    return size() > maxEntries || eldest.getValue().isExpired(System.currentTimeMillis());
                }
            });
        }

        @Override
        public String getName() {
            return name;
        }

        @Override
        public Object getNativeCache() {
            return store;
        }

        @Override
        public ValueWrapper get(Object key) {
            long now = System.currentTimeMillis();
            CacheEntry entry = store.get(key);
            if (entry == null) {
                return null;
            }
            if (entry.isExpired(now)) {
                store.remove(key);
                return null;
            }
            return new SimpleValueWrapper(entry.value());
        }

        @Override
        @SuppressWarnings("unchecked")
        public <T> T get(Object key, Class<T> type) {
            ValueWrapper wrapper = get(key);
            if (wrapper == null) {
                return null;
            }
            Object val = wrapper.get();
            if (type != null && val != null && !type.isInstance(val)) {
                throw new IllegalStateException("Cached value is not of required type [" + type.getName() + "]");
            }
            return (T) val;
        }

        @Override
        @SuppressWarnings("unchecked")
        public <T> T get(Object key, Callable<T> valueLoader) {
            ValueWrapper existing = get(key);
            if (existing != null) {
                return (T) existing.get();
            }
            try {
                T val = valueLoader.call();
                put(key, val);
                return val;
            } catch (Exception ex) {
                throw new ValueRetrievalException(key, valueLoader, ex);
            }
        }

        @Override
        public void put(Object key, Object value) {
            store.put(key, new CacheEntry(value, System.currentTimeMillis() + ttlMillis));
        }

        @Override
        public void evict(Object key) {
            store.remove(key);
        }

        @Override
        public void clear() {
            store.clear();
        }
    }
}
