-- MySQL dump 10.13  Distrib 8.0.45, for Win64 (x86_64)
--
-- Host: localhost    Database: accounting_tool
-- ------------------------------------------------------
-- Server version	8.0.45

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `accounting_tool`
--

--
-- Table structure for table `ai_learning_rules`
--

DROP TABLE IF EXISTS `ai_learning_rules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_learning_rules` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `keyword` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `enabled` tinyint(1) DEFAULT '1',
  `hit_count` int DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `category_id` (`category_id`),
  KEY `idx_ai_rules_user` (`user_id`,`keyword`),
  CONSTRAINT `ai_learning_rules_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ai_learning_rules_ibfk_2` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ai_learning_rules`
--

LOCK TABLES `ai_learning_rules` WRITE;
/*!40000 ALTER TABLE `ai_learning_rules` DISABLE KEYS */;
/*!40000 ALTER TABLE `ai_learning_rules` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `backups`
--

DROP TABLE IF EXISTS `backups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `backups` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `data_json` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `backups_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `backups`
--

LOCK TABLES `backups` WRITE;
/*!40000 ALTER TABLE `backups` DISABLE KEYS */;
/*!40000 ALTER TABLE `backups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `budgets`
--

DROP TABLE IF EXISTS `budgets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `budgets` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `family_id` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `category_id` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `amount` decimal(12,2) NOT NULL,
  `month` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `family_id` (`family_id`),
  KEY `category_id` (`category_id`),
  KEY `idx_budgets_user_month` (`user_id`,`month`),
  CONSTRAINT `budgets_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `budgets_ibfk_2` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE,
  CONSTRAINT `budgets_ibfk_3` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `budgets`
--

LOCK TABLES `budgets` WRITE;
/*!40000 ALTER TABLE `budgets` DISABLE KEYS */;
/*!40000 ALTER TABLE `budgets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `categories`
--

DROP TABLE IF EXISTS `categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `categories` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `parent_id` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `icon` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT '馃摝',
  `color` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT '#36B37E',
  `type` enum('expense','income') COLLATE utf8mb4_unicode_ci DEFAULT 'expense',
  `is_system` tinyint(1) DEFAULT '0',
  `sort_order` int DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  KEY `parent_id` (`parent_id`),
  CONSTRAINT `categories_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `categories_ibfk_2` FOREIGN KEY (`parent_id`) REFERENCES `categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `categories`
--

LOCK TABLES `categories` WRITE;
/*!40000 ALTER TABLE `categories` DISABLE KEYS */;
INSERT INTO `categories` VALUES ('0a099ce1-4bd3-44c2-bacf-f4c49eb6c0cf',NULL,'56cc2a36-56ea-4bf4-971c-a6abb7c464ef','早餐','🍜','#36B37E','expense',1,0,'2026-06-24 10:07:50'),('116f8be2-0fc5-4137-b2a1-b39108e452dd',NULL,'ff5af234-dbf5-4ef8-92b8-21ac714fcde0','服饰','🛍️','#722ED1','expense',1,0,'2026-06-24 10:07:50'),('1454a186-3af2-4558-bce1-039a34ff2a73',NULL,'89596cca-4a1b-4b82-9ab6-af4a048fea06','红包','💰','#00B42A','income',1,1,'2026-06-24 10:07:50'),('15d22921-4108-45d0-89d1-6a80cf4d9631',NULL,'89596cca-4a1b-4b82-9ab6-af4a048fea06','工资','💰','#00B42A','income',1,0,'2026-06-24 10:07:50'),('1877e38d-53c6-4921-b539-094ae6755874',NULL,NULL,'人情往来','🎁','#F7BA1E','expense',1,6,'2026-06-24 10:07:50'),('1b007885-79fb-4741-a3cd-577f8c3609f8',NULL,'bd37b0d1-7e1e-402f-8a00-9cad519ef0c6','打车','🚇','#3491FA','expense',1,2,'2026-06-24 10:07:50'),('1ea450fe-0e06-4353-9fc0-657716e8ce06',NULL,NULL,'医疗健康','💊','#14C9C9','expense',1,5,'2026-06-24 10:07:50'),('27d91a41-655f-4883-955b-aff47660ee08',NULL,'1ea450fe-0e06-4353-9fc0-657716e8ce06','就医','💊','#14C9C9','expense',1,2,'2026-06-24 10:07:50'),('282c8be3-0389-4481-bb71-32a5fd297187',NULL,'c488e003-ab6d-4288-9871-e67a6e3ceb08','健身','🎮','#EB2F96','expense',1,3,'2026-06-24 10:07:50'),('2af60ec0-e678-429c-b13a-329c84f266dc',NULL,'5547e83f-98eb-402d-815e-d467759ee500','房租','🏠','#F77234','expense',1,0,'2026-06-24 10:07:50'),('2b88a879-5016-46f1-a45e-2bcd3e859a3c',NULL,'5547e83f-98eb-402d-815e-d467759ee500','燃气','🏠','#F77234','expense',1,2,'2026-06-24 10:07:50'),('3cf8fe20-b76b-47bb-ba6a-c35d586a6e57',NULL,'5547e83f-98eb-402d-815e-d467759ee500','物业费','🏠','#F77234','expense',1,3,'2026-06-24 10:07:50'),('40165081-7aef-474d-a507-79b66a1255c3',NULL,'ff5af234-dbf5-4ef8-92b8-21ac714fcde0','饰品','🛍️','#722ED1','expense',1,4,'2026-06-24 10:07:50'),('4972634f-7805-4b1e-a1ae-43b73cfea60d',NULL,'56cc2a36-56ea-4bf4-971c-a6abb7c464ef','聚餐','🍜','#36B37E','expense',1,5,'2026-06-24 10:07:50'),('4ae32b2c-3aac-4498-86f5-779cd3e4e0ac',NULL,'c488e003-ab6d-4288-9871-e67a6e3ceb08','旅游','🎮','#EB2F96','expense',1,1,'2026-06-24 10:07:50'),('5547e83f-98eb-402d-815e-d467759ee500',NULL,NULL,'居住房租','🏠','#F77234','expense',1,3,'2026-06-24 10:07:50'),('55acf09d-2ea0-471a-b545-805da062874f',NULL,'c488e003-ab6d-4288-9871-e67a6e3ceb08','电影','🎮','#EB2F96','expense',1,0,'2026-06-24 10:07:50'),('56cc2a36-56ea-4bf4-971c-a6abb7c464ef',NULL,NULL,'餐饮美食','🍜','#36B37E','expense',1,0,'2026-06-24 10:07:50'),('5918b1ba-cb2c-4ca8-80e9-0977f1f9d034',NULL,'5547e83f-98eb-402d-815e-d467759ee500','水电','🏠','#F77234','expense',1,1,'2026-06-24 10:07:50'),('65fae566-2b5a-44c7-bc69-bcfc53b9f260',NULL,'ff5af234-dbf5-4ef8-92b8-21ac714fcde0','日用品','🛍️','#722ED1','expense',1,3,'2026-06-24 10:07:50'),('6c7c7d6e-4d5a-4e3c-be5c-0d008a1d81c5',NULL,'1877e38d-53c6-4921-b539-094ae6755874','请客','🎁','#F7BA1E','expense',1,2,'2026-06-24 10:07:50'),('7b05cf8c-6ac6-4a43-a3f0-6d9fb0741df4',NULL,'ff5af234-dbf5-4ef8-92b8-21ac714fcde0','美妆','🛍️','#722ED1','expense',1,1,'2026-06-24 10:07:50'),('8529455a-b2bb-4465-973d-d197630f1430',NULL,'5547e83f-98eb-402d-815e-d467759ee500','网费','🏠','#F77234','expense',1,4,'2026-06-24 10:07:50'),('89596cca-4a1b-4b82-9ab6-af4a048fea06',NULL,NULL,'收入','💰','#00B42A','income',1,7,'2026-06-24 10:07:50'),('8a05859c-4b51-41fe-9428-8cc4d62d2f14',NULL,'1ea450fe-0e06-4353-9fc0-657716e8ce06','体检','💊','#14C9C9','expense',1,1,'2026-06-24 10:07:50'),('8cc45c51-5f89-4b6e-8f56-400a64909c4b',NULL,'bd37b0d1-7e1e-402f-8a00-9cad519ef0c6','公交','🚇','#3491FA','expense',1,0,'2026-06-24 10:07:50'),('910e8fd9-ab43-4b8d-bea2-3617dee6d2e4',NULL,'bd37b0d1-7e1e-402f-8a00-9cad519ef0c6','停车','🚇','#3491FA','expense',1,4,'2026-06-24 10:07:50'),('93b9b5dd-d03f-4f99-969c-5e8beac2651e',NULL,'1877e38d-53c6-4921-b539-094ae6755874','红包','🎁','#F7BA1E','expense',1,0,'2026-06-24 10:07:50'),('97861b2b-9294-4eb6-9ad7-b16b4da32efd',NULL,'bd37b0d1-7e1e-402f-8a00-9cad519ef0c6','高速费','🚇','#3491FA','expense',1,5,'2026-06-24 10:07:50'),('ad8d8abb-c535-41ac-a0a8-34d99f049e3a',NULL,'c488e003-ab6d-4288-9871-e67a6e3ceb08','游戏','🎮','#EB2F96','expense',1,2,'2026-06-24 10:07:50'),('b2547ff4-9e9a-4efa-8f12-28f97be16ffd',NULL,'1877e38d-53c6-4921-b539-094ae6755874','送礼','🎁','#F7BA1E','expense',1,1,'2026-06-24 10:07:50'),('b50692ce-044b-4bbc-bcb7-e01fb4ed7087',NULL,'bd37b0d1-7e1e-402f-8a00-9cad519ef0c6','地铁','🚇','#3491FA','expense',1,1,'2026-06-24 10:07:50'),('bbc11fb2-c2cb-4f23-98a9-b7ba850596aa',NULL,'56cc2a36-56ea-4bf4-971c-a6abb7c464ef','零食','🍜','#36B37E','expense',1,4,'2026-06-24 10:07:50'),('bd37b0d1-7e1e-402f-8a00-9cad519ef0c6',NULL,NULL,'交通出行','🚇','#3491FA','expense',1,1,'2026-06-24 10:07:50'),('bf1a9574-80a4-46b1-8511-1ce404ea0d14',NULL,'1ea450fe-0e06-4353-9fc0-657716e8ce06','药品','💊','#14C9C9','expense',1,0,'2026-06-24 10:07:50'),('c02831b4-5c2b-466c-ad56-4659b5665d14',NULL,'56cc2a36-56ea-4bf4-971c-a6abb7c464ef','晚餐','🍜','#36B37E','expense',1,2,'2026-06-24 10:07:50'),('c488e003-ab6d-4288-9871-e67a6e3ceb08',NULL,NULL,'娱乐休闲','🎮','#EB2F96','expense',1,4,'2026-06-24 10:07:50'),('d5b8dca7-86f9-4f4a-b635-d29804c6d472',NULL,'89596cca-4a1b-4b82-9ab6-af4a048fea06','理财收益','💰','#00B42A','income',1,3,'2026-06-24 10:07:50'),('daffec67-7a9d-4656-83f5-4ae7dd3291be',NULL,'89596cca-4a1b-4b82-9ab6-af4a048fea06','兼职','💰','#00B42A','income',1,2,'2026-06-24 10:07:50'),('db37978e-65a7-45a3-aa7c-30666ab01797',NULL,'56cc2a36-56ea-4bf4-971c-a6abb7c464ef','奶茶','🍜','#36B37E','expense',1,3,'2026-06-24 10:07:50'),('e5accae9-494b-4e37-8738-7789ceb8e02c',NULL,'ff5af234-dbf5-4ef8-92b8-21ac714fcde0','数码','🛍️','#722ED1','expense',1,2,'2026-06-24 10:07:50'),('f04a42b8-9571-4041-a8d6-c2aa37bf6fa1',NULL,'56cc2a36-56ea-4bf4-971c-a6abb7c464ef','午餐','🍜','#36B37E','expense',1,1,'2026-06-24 10:07:50'),('f9fa63a8-d330-4935-89a9-70bef7382592',NULL,'bd37b0d1-7e1e-402f-8a00-9cad519ef0c6','加油','🚇','#3491FA','expense',1,3,'2026-06-24 10:07:50'),('ff5af234-dbf5-4ef8-92b8-21ac714fcde0',NULL,NULL,'购物消费','🛍️','#722ED1','expense',1,2,'2026-06-24 10:07:50');
/*!40000 ALTER TABLE `categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `families`
--

DROP TABLE IF EXISTS `families`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `families` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `invite_code` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `admin_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `monthly_budget` decimal(12,2) DEFAULT '0.00',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `invite_code` (`invite_code`),
  KEY `admin_id` (`admin_id`),
  CONSTRAINT `families_ibfk_1` FOREIGN KEY (`admin_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `families`
--

LOCK TABLES `families` WRITE;
/*!40000 ALTER TABLE `families` DISABLE KEYS */;
/*!40000 ALTER TABLE `families` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `family_members`
--

DROP TABLE IF EXISTS `family_members`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `family_members` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `family_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` enum('admin','member') COLLATE utf8mb4_unicode_ci DEFAULT 'member',
  `joined_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_family_user` (`family_id`,`user_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `family_members_ibfk_1` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE,
  CONSTRAINT `family_members_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `family_members`
--

LOCK TABLES `family_members` WRITE;
/*!40000 ALTER TABLE `family_members` DISABLE KEYS */;
/*!40000 ALTER TABLE `family_members` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `transactions`
--

DROP TABLE IF EXISTS `transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `transactions` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `family_id` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `category_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `type` enum('expense','income') COLLATE utf8mb4_unicode_ci DEFAULT 'expense',
  `scope` enum('personal','family') COLLATE utf8mb4_unicode_ci DEFAULT 'personal',
  `note` text COLLATE utf8mb4_unicode_ci,
  `image_url` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `transaction_date` date NOT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `category_id` (`category_id`),
  KEY `idx_transactions_user_date` (`user_id`,`transaction_date`),
  KEY `idx_transactions_family` (`family_id`),
  CONSTRAINT `transactions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `transactions_ibfk_2` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE SET NULL,
  CONSTRAINT `transactions_ibfk_3` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `transactions`
--

LOCK TABLES `transactions` WRITE;
/*!40000 ALTER TABLE `transactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `transactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `username` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nickname` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT '',
  `avatar` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT '',
  `currency` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT 'CNY',
  `monthly_budget` decimal(12,2) DEFAULT '0.00',
  `consumption_preference` text COLLATE utf8mb4_unicode_ci,
  `privacy_lock_enabled` tinyint(1) DEFAULT '0',
  `privacy_lock_hash` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `theme` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT 'light',
  `ai_model_primary` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'glm-4-flash',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES ('98934b1d-1c1b-4ac4-9495-77d82474bc39','cyrus','$2a$10$U631tYVyFxcI4oFxuQjgluTd0O.NnHM/epkaaTqPidEwU.ISm6sSK','Cyrus','','CNY',0.00,NULL,0,NULL,'light','glm-4-flash','2026-06-24 10:09:19','2026-06-24 10:09:19');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping routines for database 'accounting_tool'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-06-30 14:04:00
